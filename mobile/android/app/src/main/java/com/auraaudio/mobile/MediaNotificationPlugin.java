package com.auraaudio.mobile;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;

import androidx.core.app.NotificationCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "MediaNotification")
public class MediaNotificationPlugin extends Plugin {

    private static final String CHANNEL_ID = "simple_music_playback_channel";
    private static final int NOTIFICATION_ID = 4040;

    public static final String ACTION_PLAY = "com.auraaudio.mobile.ACTION_PLAY";
    public static final String ACTION_PAUSE = "com.auraaudio.mobile.ACTION_PAUSE";
    public static final String ACTION_NEXT = "com.auraaudio.mobile.ACTION_NEXT";
    public static final String ACTION_PREV = "com.auraaudio.mobile.ACTION_PREV";

    private MediaSessionCompat mediaSession;
    private NotificationManager notificationManager;
    private BroadcastReceiver actionReceiver;

    private String currentTitle = "Simple Music";
    private String currentArtist = "Artis";
    private String currentCoverUrl = "";
    private long currentDuration = 0;
    private boolean isPlaying = false;
    private Bitmap currentCoverBitmap = null;

    @Override
    public void load() {
        super.load();
        Context ctx = getContext();
        notificationManager = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);

        createNotificationChannel();
        initMediaSession();
        registerActionReceiver();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Simple Music Playback",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Kontrol pemutaran musik di notifikasi dan layar kunci");
            channel.setShowBadge(false);
            channel.setSound(null, null);
            channel.enableVibration(false);
            if (notificationManager != null) {
                notificationManager.createNotificationChannel(channel);
            }
        }
    }

    private void initMediaSession() {
        Context ctx = getContext();
        mediaSession = new MediaSessionCompat(ctx, "SimpleMusicSession");
        mediaSession.setFlags(
                MediaSessionCompat.FLAG_HANDLES_MEDIA_BUTTONS |
                MediaSessionCompat.FLAG_HANDLES_TRANSPORT_CONTROLS
        );

        mediaSession.setCallback(new MediaSessionCompat.Callback() {
            @Override
            public void onPlay() {
                dispatchAction("play", 0);
            }

            @Override
            public void onPause() {
                dispatchAction("pause", 0);
            }

            @Override
            public void onSkipToNext() {
                dispatchAction("next", 0);
            }

            @Override
            public void onSkipToPrevious() {
                dispatchAction("prev", 0);
            }

            @Override
            public void onSeekTo(long pos) {
                dispatchAction("seek", pos / 1000.0);
            }
        });

        mediaSession.setActive(true);
    }

    private void registerActionReceiver() {
        actionReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null || intent.getAction() == null) return;
                String action = intent.getAction();
                if (ACTION_PLAY.equals(action)) {
                    dispatchAction("play", 0);
                } else if (ACTION_PAUSE.equals(action)) {
                    dispatchAction("pause", 0);
                } else if (ACTION_NEXT.equals(action)) {
                    dispatchAction("next", 0);
                } else if (ACTION_PREV.equals(action)) {
                    dispatchAction("prev", 0);
                }
            }
        };

        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_PLAY);
        filter.addAction(ACTION_PAUSE);
        filter.addAction(ACTION_NEXT);
        filter.addAction(ACTION_PREV);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getContext().registerReceiver(actionReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            getContext().registerReceiver(actionReceiver, filter);
        }
    }

    private void dispatchAction(String action, double position) {
        JSObject ret = new JSObject();
        ret.put("action", action);
        ret.put("position", position);
        notifyListeners("mediaAction", ret);
    }

    @PluginMethod
    public void updateMetadata(PluginCall call) {
        try {
            String title = call.getString("title", "Simple Music");
            String artist = call.getString("artist", "Artis");
            String coverUrl = call.getString("coverUrl", "");
            long durationMs = (long) (call.getDouble("duration", 0.0) * 1000);
            boolean playing = call.getBoolean("isPlaying", false);
            long positionMs = (long) (call.getDouble("position", 0.0) * 1000);

            this.currentTitle = title != null ? title : "Simple Music";
            this.currentArtist = artist != null ? artist : "Artis";
            this.currentDuration = durationMs;
            this.isPlaying = playing;

            updateSessionPlaybackState(playing, positionMs);
            updateSessionMetadata(this.currentTitle, this.currentArtist, durationMs, currentCoverBitmap);

            // If cover URL changed, load new bitmap asynchronously
            if (coverUrl != null && !coverUrl.isEmpty() && !coverUrl.equals(currentCoverUrl)) {
                this.currentCoverUrl = coverUrl;
                new Thread(() -> {
                    try {
                        Bitmap bmp = loadBitmapFromUrl(coverUrl);
                        if (bmp != null) {
                            currentCoverBitmap = bmp;
                            updateSessionMetadata(currentTitle, currentArtist, currentDuration, bmp);
                            buildAndPostNotification();
                        }
                    } catch (Throwable ignored) {}
                }).start();
            }

            buildAndPostNotification();
            call.resolve();
        } catch (Throwable t) {
            call.resolve();
        }
    }

    @PluginMethod
    public void updatePlaybackState(PluginCall call) {
        try {
            boolean playing = call.getBoolean("isPlaying", false);
            long positionMs = (long) (call.getDouble("position", 0.0) * 1000);
            this.isPlaying = playing;

            updateSessionPlaybackState(playing, positionMs);
            buildAndPostNotification();
            call.resolve();
        } catch (Throwable t) {
            call.resolve();
        }
    }

    @PluginMethod
    public void clear(PluginCall call) {
        try {
            if (notificationManager != null) {
                notificationManager.cancel(NOTIFICATION_ID);
            }
            if (mediaSession != null) {
                mediaSession.setActive(false);
            }
        } catch (Throwable ignored) {}
        call.resolve();
    }

    private void updateSessionPlaybackState(boolean playing, long positionMs) {
        if (mediaSession == null) return;
        long actions = PlaybackStateCompat.ACTION_PLAY |
                PlaybackStateCompat.ACTION_PAUSE |
                PlaybackStateCompat.ACTION_SKIP_TO_NEXT |
                PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS |
                PlaybackStateCompat.ACTION_SEEK_TO;

        int state = playing ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED;
        PlaybackStateCompat.Builder stateBuilder = new PlaybackStateCompat.Builder()
                .setActions(actions)
                .setState(state, positionMs, 1.0f);

        mediaSession.setPlaybackState(stateBuilder.build());
    }

    private void updateSessionMetadata(String title, String artist, long durationMs, Bitmap artwork) {
        if (mediaSession == null) return;
        MediaMetadataCompat.Builder metaBuilder = new MediaMetadataCompat.Builder()
                .putString(MediaMetadataCompat.METADATA_KEY_TITLE, title)
                .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, artist)
                .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "Simple Music")
                .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, durationMs);

        if (artwork != null) {
            metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, artwork);
        }

        mediaSession.setMetadata(metaBuilder.build());
    }

    private void buildAndPostNotification() {
        try {
            Context ctx = getContext();
            if (ctx == null || notificationManager == null || mediaSession == null) return;

            // Content intent to open MainActivity
            Intent contentIntent = new Intent(ctx, MainActivity.class);
            contentIntent.setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent pContentIntent = PendingIntent.getActivity(
                    ctx, 0, contentIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            // Action Intents
            PendingIntent pPrev = PendingIntent.getBroadcast(
                    ctx, 1, new Intent(ACTION_PREV), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            PendingIntent pPlayPause = PendingIntent.getBroadcast(
                    ctx, 2, new Intent(isPlaying ? ACTION_PAUSE : ACTION_PLAY), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            PendingIntent pNext = PendingIntent.getBroadcast(
                    ctx, 3, new Intent(ACTION_NEXT), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_ID)
                    .setSmallIcon(android.R.drawable.ic_media_play)
                    .setContentTitle(currentTitle)
                    .setContentText(currentArtist)
                    .setSubText("Simple Music")
                    .setContentIntent(pContentIntent)
                    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                    .setPriority(NotificationCompat.PRIORITY_LOW)
                    .setOnlyAlertOnce(true)
                    .setOngoing(isPlaying);

            if (currentCoverBitmap != null) {
                builder.setLargeIcon(currentCoverBitmap);
            }

            // Add Transport Control Actions
            builder.addAction(android.R.drawable.ic_media_previous, "Previous", pPrev);
            if (isPlaying) {
                builder.addAction(android.R.drawable.ic_media_pause, "Pause", pPlayPause);
            } else {
                builder.addAction(android.R.drawable.ic_media_play, "Play", pPlayPause);
            }
            builder.addAction(android.R.drawable.ic_media_next, "Next", pNext);

            androidx.media.app.NotificationCompat.MediaStyle mediaStyle =
                    new androidx.media.app.NotificationCompat.MediaStyle()
                            .setMediaSession(mediaSession.getSessionToken())
                            .setShowActionsInCompactView(0, 1, 2);

            builder.setStyle(mediaStyle);

            try {
                notificationManager.notify(NOTIFICATION_ID, builder.build());
            } catch (Throwable ignored) {
                // Ignore any notification manager errors (e.g. permission or system level)
            }
        } catch (Throwable ignored) {}
    }

    private Bitmap loadBitmapFromUrl(String src) {
        try {
            URL url = new URL(src);
            HttpURLConnection connection = (HttpURLConnection) url.openConnection();
            connection.setDoInput(true);
            connection.setConnectTimeout(4000);
            connection.setReadTimeout(4000);
            connection.connect();
            InputStream input = connection.getInputStream();
            Bitmap bmp = BitmapFactory.decodeStream(input);
            input.close();
            return bmp;
        } catch (Exception e) {
            return null;
        }
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        try {
            if (actionReceiver != null) {
                getContext().unregisterReceiver(actionReceiver);
                actionReceiver = null;
            }
            if (mediaSession != null) {
                mediaSession.setActive(false);
                mediaSession.release();
                mediaSession = null;
            }
            if (notificationManager != null) {
                notificationManager.cancel(NOTIFICATION_ID);
            }
        } catch (Exception ignored) {}
    }
}

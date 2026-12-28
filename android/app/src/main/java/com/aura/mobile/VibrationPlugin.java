package com.aura.mobile;

import android.content.Context;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;

/**
 * A meditation's vibration as it begins and ends (src/lib/haptics.ts, through src/lib/android.ts).
 *
 * Capacitor's own Haptics vibrates without saying what for, and Android takes a short
 * vibration like that for touch feedback: nothing is felt while the phone's touch vibration
 * is off or battery saver is on, and some phones (the owner's Xiaomi, October 2026) mute it
 * in silent mode as well. Here it is played as an alarm's vibration, which Android lets
 * through all of those: a meditation is sat with the phone on silent and the eyes closed.
 * Its own switch (prefs.haptics) is how it is turned off.
 */
@CapacitorPlugin(name = "Vibration")
public class VibrationPlugin extends Plugin {

    /** The longest a pulse or a pause may be: it is felt, never a buzzing phone. */
    private static final long MAX_STEP_MS = 1000;

    private Vibrator vibrator;

    @Override
    public void load() {
        Context context = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager manager = (VibratorManager) context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            vibrator = manager == null ? null : manager.getDefaultVibrator();
        } else {
            vibrator = legacyVibrator(context);
        }
    }

    @SuppressWarnings("deprecation")
    private static Vibrator legacyVibrator(Context context) {
        return (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
    }

    /** `pattern`: on, off, on, … in milliseconds; the pulses are played as one waveform. */
    @PluginMethod
    public void play(PluginCall call) {
        if (vibrator == null || !vibrator.hasVibrator()) {
            call.resolve();
            return;
        }
        JSArray pattern = call.getArray("pattern");
        if (pattern == null || pattern.length() == 0) {
            call.reject("No pattern");
            return;
        }
        // A waveform starts with a pause: nought, then the pulses and pauses as given.
        long[] timings = new long[pattern.length() + 1];
        int[] amplitudes = new int[pattern.length() + 1];
        boolean strength = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && vibrator.hasAmplitudeControl();
        try {
            for (int i = 0; i < pattern.length(); i++) {
                timings[i + 1] = Math.max(1, Math.min(MAX_STEP_MS, pattern.getLong(i)));
                boolean on = i % 2 == 0;
                // Full strength where the motor can be told: an older one is barely felt below it.
                amplitudes[i + 1] = on ? (strength ? 255 : VibrationEffect.DEFAULT_AMPLITUDE) : 0;
            }
        } catch (JSONException e) {
            call.reject("Not a pattern");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            vibrator.vibrate(
                VibrationEffect.createWaveform(timings, amplitudes, -1),
                VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM)
            );
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            vibrateWithAudioAttributes(VibrationEffect.createWaveform(timings, amplitudes, -1));
        } else {
            vibrateLegacy(timings);
        }
        call.resolve();
    }

    @SuppressWarnings("deprecation")
    private void vibrateWithAudioAttributes(VibrationEffect effect) {
        vibrator.vibrate(effect, alarm());
    }

    @SuppressWarnings("deprecation")
    private void vibrateLegacy(long[] timings) {
        vibrator.vibrate(timings, -1, alarm());
    }

    private static AudioAttributes alarm() {
        return new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
    }
}

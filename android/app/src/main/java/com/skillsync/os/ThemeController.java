package com.skillsync.os;

import android.app.Activity;
import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.Window;
import android.webkit.WebView;

import androidx.core.content.ContextCompat;
import androidx.core.graphics.ColorUtils;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

/**
 * Keeps the Android window in step with the web app: transparent edge-to-edge
 * bars, readable bar icons, and a window colour that never shows a stray flash.
 *
 * A cold start is always cobalt, the colour of the splash screen and of the
 * launch cover that takes over from it. The web app then reports the page
 * colour and which icons can be read over what is on screen.
 */
final class ThemeController {

    /** First WebView that reports safe areas to the page itself. */
    private static final int EDGE_TO_EDGE_WEBVIEW = 140;

    private static boolean lightPage = false;
    private static Integer pageColor = null;

    private ThemeController() {}

    /** Cold start: the splash colour, white icons. */
    static void applyLaunch(Activity activity) {
        lightPage = false;
        pageColor = null;
        reapply(activity);
    }

    /** "light" asks for dark icons, "dark" for white ones. UI thread only. */
    static void apply(Activity activity, String theme, String background) {
        lightPage = "light".equals(theme);
        pageColor = parseColor(background);
        reapply(activity);
    }

    /** Restores the last state after the system has redrawn the bars itself. */
    static void reapply(Activity activity) {
        if (activity == null) return;
        boolean launching = pageColor == null;
        int color = launching
                ? ContextCompat.getColor(activity, R.color.skillsyncBrand)
                : pageColor;
        Window window = activity.getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, !canDrawBehindBars());
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);

        View decor = window.getDecorView();
        decor.setBackgroundColor(color);
        if (activity instanceof MainActivity) {
            WebView webView = ((MainActivity) activity).webView();
            if (webView != null) {
                // Until the page has drawn, the splash picture shows through it.
                webView.setBackgroundColor(launching ? Color.TRANSPARENT : color);
                View frame = (View) webView.getParent();
                if (frame != null && launching) frame.setBackgroundResource(R.drawable.splash);
                else if (frame != null) frame.setBackgroundColor(color);
            }
        }

        WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(window, decor);
        controller.setAppearanceLightStatusBars(lightPage);
        // The bottom bar always lies over the page, also while Home's header is up.
        controller.setAppearanceLightNavigationBars(
                !launching && ColorUtils.calculateLuminance(color) > 0.5);
    }

    /** The phone's own dark mode; only "Match phone" ever acts on it. */
    static boolean isSystemDark(Context context) {
        int night = context.getResources().getConfiguration().uiMode
                & Configuration.UI_MODE_NIGHT_MASK;
        return night == Configuration.UI_MODE_NIGHT_YES;
    }

    /**
     * Older WebViews never learn the bar sizes, so on them Android keeps the app
     * between the bars instead. From Android 15 the system decides for us.
     */
    private static boolean canDrawBehindBars() {
        if (Build.VERSION.SDK_INT >= 35) return true;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false;
        try {
            String version = WebView.getCurrentWebViewPackage().versionName;
            return Integer.parseInt(version.split("\\.")[0]) >= EDGE_TO_EDGE_WEBVIEW;
        } catch (RuntimeException unknown) {
            return false;
        }
    }

    private static Integer parseColor(String value) {
        try {
            return value == null ? null : Color.parseColor(value);
        } catch (IllegalArgumentException invalid) {
            return null;
        }
    }
}

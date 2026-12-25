package com.skillsync.os;

import android.content.Intent;
import android.content.res.Configuration;
import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    /** Route requested by a notification tap; consumed by the web app once. */
    private static String pendingRoute = null;

    /** Two renderer crashes closer together than this are a fault, not memory pressure. */
    private static final long CRASH_LOOP_MS = 20_000;
    private static long lastRendererCrash = 0;

    static synchronized String takePendingRoute() {
        String route = pendingRoute;
        pendingRoute = null;
        return route;
    }

    private static synchronized void setPendingRoute(String route) {
        pendingRoute = route;
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SkillSyncNativePlugin.class);
        super.onCreate(savedInstanceState);
        ThemeController.applyLaunch(this);
        surviveRendererCrash();
        ReminderScheduler.ensureChannel(this);
        ReminderScheduler.rescheduleAll(this);

        // Home screen widgets: keep the midnight repaint armed and show the
        // latest cached snapshot as soon as the app starts.
        WidgetScheduler.armNextMidnight(this);
        WidgetUpdater.refreshAll(this);

        // Registered after Capacitor's own callback, so this one wins.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                goBack();
            }
        });

        // Only for a fresh start: a rebuilt activity still holds the old intent.
        if (savedInstanceState == null) handleRouteIntent(getIntent());
    }

    /** The live WebView, or null while the bridge is starting or gone. */
    WebView webView() {
        return getBridge() != null ? getBridge().getWebView() : null;
    }

    /**
     * Back closes what is on top: a sheet, then the screen, then the app. Home
     * is always the last stop, however many screens were visited before it.
     */
    private void goBack() {
        final WebView webView = webView();
        if (webView == null) {
            finish();
            return;
        }
        webView.evaluateJavascript(
                "(window.__skillsyncOverlays||0)>0?'overlay':location.pathname==='/'?'home':'page'",
                result -> {
                    if ("\"overlay\"".equals(result)) {
                        // The topmost overlay listens for Escape and closes itself.
                        webView.evaluateJavascript(
                                "document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))",
                                null);
                    } else if ("\"page\"".equals(result)) {
                        if (webView.canGoBack()) webView.goBack();
                        else openInApp("/");
                    } else {
                        // Keeps the app warm, so coming back is instant.
                        moveTaskToBack(true);
                    }
                });
    }

    /**
     * Android may kill the page's process to free memory, or it may crash. Left
     * alone that takes the whole app down; rebuilding the screen brings it back
     * with everything that was saved. Repeated crashes are let through, so a
     * real fault cannot turn into a restart loop.
     */
    private void surviveRendererCrash() {
        if (getBridge() == null) return;
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                long now = SystemClock.elapsedRealtime();
                if (lastRendererCrash != 0 && now - lastRendererCrash < CRASH_LOOP_MS) return false;
                lastRendererCrash = now;
                if (!isFinishing() && !isDestroyed()) recreate();
                return true;
            }
        });
    }

    /** Capacitor resets the bar icons from the phone's dark mode; put ours back. */
    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        ThemeController.reapply(this);
        if (getBridge() != null) {
            getBridge().eval(
                    "window.dispatchEvent(new CustomEvent('skillsync:system-theme',{detail:"
                            + ThemeController.isSystemDark(this) + "}))",
                    null);
        }
    }

    // public, not protected: BridgeActivity already widens onResume() to public,
    // and an override may never narrow visibility (javac: "attempting to assign
    // weaker access privileges; was public").
    @Override
    public void onResume() {
        super.onResume();
        // Widget taps made while the app was closed are queued natively; tell
        // the web app to drain them as soon as it is visible again.
        notifyWidgetActivity();
    }

    private void notifyWidgetActivity() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        getBridge().getWebView().postDelayed(() -> {
            if (getBridge() != null) {
                getBridge().eval(
                        "window.dispatchEvent(new CustomEvent('skillsync:widget-actions'))",
                        null);
            }
        }, 500);
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleRouteIntent(intent);
    }

    private void handleRouteIntent(Intent intent) {
        if (intent == null) return;
        String route = intent.getStringExtra(ReminderScheduler.EXTRA_URL);
        if (route == null || route.isEmpty()) return;
        setPendingRoute(route);
        WebView webView = webView();
        if (webView != null) webView.postDelayed(() -> openInApp(route), 600);
    }

    private void openInApp(String route) {
        if (getBridge() == null) return;
        getBridge().eval(
                "window.dispatchEvent(new CustomEvent('skillsync:open',{detail:"
                        + JSONObject.quote(route) + "}))",
                null);
    }
}

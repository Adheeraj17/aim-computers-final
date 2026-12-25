package com.aimcomputers.portal;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

public class MainActivity extends Activity {

    private static final String APP_URL = "https://aim-computers-portal.onrender.com/";
    private static final String APP_HOST = "aim-computers-portal.onrender.com";

    private WebView webView;
    private LinearLayout loadingOverlay;
    private LinearLayout errorOverlay;
    private boolean hasLoadedOnce = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0b1f44"));
        root.setFitsSystemWindows(true);

        // WebView
        webView = new WebView(this);
        webView.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        root.addView(webView);

        // Native Loading Overlay (shown while Render wakes up)
        loadingOverlay = new LinearLayout(this);
        loadingOverlay.setOrientation(LinearLayout.VERTICAL);
        loadingOverlay.setGravity(Gravity.CENTER);
        loadingOverlay.setBackgroundColor(Color.parseColor("#0b1f44"));
        loadingOverlay.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        TextView brandTitle = new TextView(this);
        brandTitle.setText("AIM COMPUTERS");
        brandTitle.setTextColor(Color.WHITE);
        brandTitle.setTextSize(24);
        brandTitle.setTypeface(null, Typeface.BOLD);
        brandTitle.setGravity(Gravity.CENTER);
        loadingOverlay.addView(brandTitle);

        TextView brandSub = new TextView(this);
        brandSub.setText("Loading portal...");
        brandSub.setTextColor(Color.parseColor("#cbd5e1"));
        brandSub.setTextSize(14);
        brandSub.setPadding(0, 12, 0, 36);
        brandSub.setGravity(Gravity.CENTER);
        loadingOverlay.addView(brandSub);

        ProgressBar spinner = new ProgressBar(this);
        loadingOverlay.addView(spinner);
        root.addView(loadingOverlay);

        // Offline / Connection Error Overlay with Retry button
        errorOverlay = new LinearLayout(this);
        errorOverlay.setOrientation(LinearLayout.VERTICAL);
        errorOverlay.setGravity(Gravity.CENTER);
        errorOverlay.setBackgroundColor(Color.parseColor("#0b1f44"));
        errorOverlay.setPadding(64, 64, 64, 64);
        errorOverlay.setVisibility(View.GONE);
        errorOverlay.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        TextView errTitle = new TextView(this);
        errTitle.setText("Unable to Connect");
        errTitle.setTextColor(Color.WHITE);
        errTitle.setTextSize(20);
        errTitle.setTypeface(null, Typeface.BOLD);
        errTitle.setGravity(Gravity.CENTER);
        errorOverlay.addView(errTitle);

        TextView errMsg = new TextView(this);
        errMsg.setText("Please check your internet connection and try again.");
        errMsg.setTextColor(Color.parseColor("#cbd5e1"));
        errMsg.setTextSize(14);
        errMsg.setPadding(0, 16, 0, 36);
        errMsg.setGravity(Gravity.CENTER);
        errorOverlay.addView(errMsg);

        Button retryBtn = new Button(this);
        retryBtn.setText("Retry");
        retryBtn.setTextColor(Color.WHITE);
        retryBtn.setBackgroundColor(Color.parseColor("#1d4ed8"));
        retryBtn.setPadding(48, 20, 48, 20);
        retryBtn.setOnClickListener(v -> {
            errorOverlay.setVisibility(View.GONE);
            loadingOverlay.setVisibility(View.VISIBLE);
            webView.loadUrl(APP_URL);
        });
        errorOverlay.addView(retryBtn);
        root.addView(errorOverlay);

        setContentView(root);

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        cookieManager.setAcceptThirdPartyCookies(webView, true);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setUserAgentString(settings.getUserAgentString() + " AIMComputersApp/1.1");

        webView.setWebChromeClient(new WebChromeClient());
        webView.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
            openExternalUri(Uri.parse(url));
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleUri(request.getUrl());
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleUri(Uri.parse(url));
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                hasLoadedOnce = true;
                loadingOverlay.setVisibility(View.GONE);
                errorOverlay.setVisibility(View.GONE);
                CookieManager.getInstance().flush();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && request.isForMainFrame()) {
                    loadingOverlay.setVisibility(View.GONE);
                    errorOverlay.setVisibility(View.VISIBLE);
                }
            }

            @Override
            @SuppressWarnings("deprecation")
            public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
                if (!hasLoadedOnce) {
                    loadingOverlay.setVisibility(View.GONE);
                    errorOverlay.setVisibility(View.VISIBLE);
                }
            }
        });

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
            loadingOverlay.setVisibility(View.GONE);
        } else {
            webView.loadUrl(APP_URL);
        }
    }

    private boolean handleUri(Uri uri) {
        if (uri == null) return false;
        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
        String host = uri.getHost() != null ? uri.getHost().toLowerCase() : "";
        String path = uri.getPath() != null ? uri.getPath().toLowerCase() : "";

        // Keep main Render app pages inside WebView (except /download/apk)
        if (("https".equals(scheme) || "http".equals(scheme)) && APP_HOST.equals(host) && !path.startsWith("/download/")) {
            return false;
        }

        openExternalUri(uri);
        return true;
    }

    private void openExternalUri(Uri uri) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(MainActivity.this, "No app found to open link", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}

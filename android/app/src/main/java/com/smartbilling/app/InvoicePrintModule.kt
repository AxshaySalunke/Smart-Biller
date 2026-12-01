package com.smartbilling.app

import android.content.Context
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil

class InvoicePrintModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "InvoicePrintModule"

    @ReactMethod
    fun printHtml(html: String, jobName: String, promise: Promise) {
        UiThreadUtil.runOnUiThread {
            try {
                val activity = currentActivity
                if (activity == null) {
                    promise.reject("NO_ACTIVITY", "Current activity is null")
                    return@runOnUiThread
                }

                val webView = WebView(reactApplicationContext)
                webView.webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean = false

                    override fun onPageFinished(view: WebView?, url: String?) {
                        try {
                            val printManager = activity.getSystemService(Context.PRINT_SERVICE) as? PrintManager
                            if (printManager != null) {
                                val printAdapter = webView.createPrintDocumentAdapter(jobName)
                                val printAttributes = PrintAttributes.Builder()
                                    .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                                    .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                                    .build()
                                printManager.print(jobName, printAdapter, printAttributes)
                                promise.resolve(true)
                            } else {
                                promise.reject("PRINT_ERROR", "Android Print service is unavailable on this device")
                            }
                        } catch (err: Exception) {
                            promise.reject("PRINT_ERROR", err.message)
                        }
                    }
                }
                webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
            } catch (e: Exception) {
                promise.reject("PRINT_ERROR", e.message)
            }
        }
    }
}

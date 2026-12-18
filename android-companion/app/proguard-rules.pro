# Keep JavascriptInterface bridge methods and Huawei Wear Engine classes
-keepclassmembers class com.gtnavpro.companion.GtWatchBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.huawei.wearengine.** { *; }
-dontwarn com.huawei.wearengine.**

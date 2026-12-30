package com.webadb;

import android.app.Application;
import android.app.Instrumentation;
import android.content.Context;
import android.content.ContextWrapper;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.os.Looper;
import android.util.Base64;

import java.io.ByteArrayOutputStream;
import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.List;

/**
 * On-device helper for webadb.online App Manager.
 *
 * Runs as the shell user via `app_process`, using a synthetic
 * com.android.shell Context to call PackageManager APIs directly. This
 * yields localized application labels, versions and launcher icons
 * (including adaptive icons) without aapt2/unzip and without installing
 * an APK.
 *
 * Output:
 *   meta  → M\t<base64 pkg>\t<base64 label>\t<base64 versionName>\t<versionCode>\t<minSdk>\t<targetSdk>\t<debuggable 0|1>
 *   icon <pkg> → single line of base64-encoded PNG (empty if unavailable)
 */
public final class AppIndex {
    private static final String SHELL_PACKAGE = "com.android.shell";

    private static final class ShellContext extends ContextWrapper {
        ShellContext(Context base) {
            super(base);
        }

        @Override
        public String getPackageName() {
            return SHELL_PACKAGE;
        }

        @Override
        public String getOpPackageName() {
            return SHELL_PACKAGE;
        }

        @Override
        public Context getApplicationContext() {
            return this;
        }

    }

    private static Context createShellContext() throws Exception {
        Class<?> atClass = Class.forName("android.app.ActivityThread");
        Constructor<?> ctor = atClass.getDeclaredConstructor();
        ctor.setAccessible(true);
        Object at = ctor.newInstance();
        Field sCurrent = atClass.getDeclaredField("sCurrentActivityThread");
        sCurrent.setAccessible(true);
        sCurrent.set(null, at);
        Field mSystemThread = atClass.getDeclaredField("mSystemThread");
        mSystemThread.setAccessible(true);
        mSystemThread.setBoolean(at, true);

        // Fill the minimal AppBindData/appInfo that PackageManager paths
        // expect on Android 11+ (adapted from scrcpy's Workarounds).
        try {
            Class<?> bindClass = Class.forName("android.app.ActivityThread$AppBindData");
            Constructor<?> bindCtor = bindClass.getDeclaredConstructor();
            bindCtor.setAccessible(true);
            Object bind = bindCtor.newInstance();
            ApplicationInfo ai = new ApplicationInfo();
            ai.packageName = SHELL_PACKAGE;
            Field appInfo = bindClass.getDeclaredField("appInfo");
            appInfo.setAccessible(true);
            appInfo.set(bind, ai);
            Field mBound = atClass.getDeclaredField("mBoundApplication");
            mBound.setAccessible(true);
            mBound.set(at, bind);
        } catch (Throwable ignored) {
        }

        Method getSystemContext = atClass.getDeclaredMethod("getSystemContext");
        getSystemContext.setAccessible(true);
        Context system = (Context) getSystemContext.invoke(at);
        ShellContext context = new ShellContext(system);

        try {
            Application app = Instrumentation.newApplication(Application.class, context);
            Field mInitial = atClass.getDeclaredField("mInitialApplication");
            mInitial.setAccessible(true);
            mInitial.set(at, app);
        } catch (Throwable ignored) {
        }
        return context;
    }

    private static String b64(String value) {
        if (value == null) return "";
        return Base64.encodeToString(value.getBytes(java.nio.charset.StandardCharsets.UTF_8), Base64.NO_WRAP);
    }

    private static void printMeta(PackageManager pm) {
        List<ApplicationInfo> apps = pm.getInstalledApplications(0);
        for (ApplicationInfo ai : apps) {
            String pkg = ai.packageName;
            if (pkg == null || pkg.isEmpty()) continue;
            String label = "";
            try {
                CharSequence cs = pm.getApplicationLabel(ai);
                if (cs != null) label = cs.toString();
            } catch (Throwable ignored) {
            }
            if (label.isEmpty()) label = pkg;
            String versionName = "";
            long versionCode = 0;
            int minSdk = 0;
            int targetSdk = 0;
            boolean debuggable = (ai.flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
            try {
                PackageInfo pi = pm.getPackageInfo(pkg, 0);
                if (pi.versionName != null) versionName = pi.versionName;
                versionCode = pi.getLongVersionCode();
                if (pi.applicationInfo != null) {
                    minSdk = pi.applicationInfo.minSdkVersion;
                    targetSdk = pi.applicationInfo.targetSdkVersion;
                }
            } catch (Throwable ignored) {
            }
            System.out.println("M\t" + b64(pkg) + "\t" + b64(label) + "\t" + b64(versionName)
                    + "\t" + versionCode + "\t" + minSdk + "\t" + targetSdk + "\t" + (debuggable ? "1" : "0"));
        }
    }

    private static String renderIconBase64(PackageManager pm, String pkg) {
        try {
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            Drawable drawable = pm.getApplicationIcon(ai);
            if (drawable == null) return null;
            int size = 96;
            Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);
            drawable.setBounds(0, 0, size, size);
            drawable.draw(canvas);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, out);
            bitmap.recycle();
            return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } catch (Throwable t) {
            System.err.println("AppIndex icon error for " + pkg + ": " + t);
            return null;
        }
    }

    private static void printIcons(PackageManager pm, String[] pkgs) {
        for (String pkg : pkgs) {
            String png = renderIconBase64(pm, pkg);
            if (png != null) {
                System.out.println("I\t" + b64(pkg) + "\t" + png);
            }
        }
    }

    public static void main(String[] args) {
        try {
            // ActivityThread/Resources construct Handlers on this thread.
            if (Looper.myLooper() == null) Looper.prepareMainLooper();
            Context context = createShellContext();
            PackageManager pm = context.getPackageManager();
            String mode = args.length > 0 ? args[0] : "meta";
            if ("icon".equals(mode)) {
                if (args.length > 1) {
                    String png = renderIconBase64(pm, args[1]);
                    if (png != null) System.out.println(png);
                }
            } else if ("icons".equals(mode)) {
                if (args.length > 1) {
                    String[] pkgs = new String[args.length - 1];
                    System.arraycopy(args, 1, pkgs, 0, pkgs.length);
                    printIcons(pm, pkgs);
                }
            } else {
                printMeta(pm);
            }
        } catch (Throwable t) {
            t.printStackTrace(System.err);
            System.exit(1);
        }
    }
}

package app.tomo.kitchen;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Capacitor plugin contract for native on-device GGUF inference via llama.cpp.
 *
 * Attach your compiled llama.cpp JNI wrapper (libllama.so) here to run fast
 * CPU/Vulkan inference on Android without depending on WebGPU.
 */
@CapacitorPlugin(name = "TomoLlm")
public class TomoLlmPlugin extends Plugin {

    @PluginMethod
    public void getStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("available", false);
        ret.put("ready", false);
        ret.put("backend", "llama.cpp-stub");
        ret.put("note", "Link llama.cpp JNI native library to enable on-device GGUF inference.");
        call.resolve(ret);
    }

    @PluginMethod
    public void generate(PluginCall call) {
        call.reject("llama.cpp native library is not linked in this build yet.");
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        call.resolve();
    }

    @PluginMethod
    public void unload(PluginCall call) {
        call.resolve();
    }
}

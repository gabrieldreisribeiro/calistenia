package com.gabrielreis.calistenia;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;

/**
 * Reconhecimento de voz contínuo para os comandos do treino.
 * - Usa o reconhecedor NO APARELHO quando existe (Android 12+), sem internet e mais rápido.
 * - Manda resultados parciais: o app reage no meio da frase, sem esperar o silêncio.
 * - Religa o microfone aqui mesmo no Android, sem ida e volta pelo JavaScript.
 */
@CapacitorPlugin(
    name = "VozLocal",
    permissions = { @Permission(alias = "microfone", strings = { Manifest.permission.RECORD_AUDIO }) }
)
public class VozLocalPlugin extends Plugin {

    private static final int ERRO_IDIOMA_NAO_SUPORTADO = 12; // SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED (API 31)
    private static final int ERRO_IDIOMA_INDISPONIVEL = 13;  // SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE (API 31)

    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer rec;
    private boolean ativo = false;
    private boolean noAparelho = false;
    private boolean forcarNuvem = false;
    private String idioma = "pt-BR";
    private int frase = 0;

    @PluginMethod
    public void iniciar(PluginCall call) {
        if (getPermissionState("microfone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microfone", call, "permissaoMicrofone");
            return;
        }
        comecar(call);
    }

    @PermissionCallback
    private void permissaoMicrofone(PluginCall call) {
        if (getPermissionState("microfone") == PermissionState.GRANTED) comecar(call);
        else call.reject("Permissão do microfone negada.");
    }

    private void comecar(PluginCall call) {
        idioma = call.getString("idioma", "pt-BR");
        main.post(() -> {
            if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
                call.reject("Este aparelho não tem reconhecimento de voz.");
                return;
            }
            ativo = true;
            criar();
            ouvir();
            JSObject r = new JSObject();
            r.put("noAparelho", noAparelho);
            call.resolve(r);
        });
    }

    @PluginMethod
    public void parar(PluginCall call) {
        main.post(() -> {
            ativo = false;
            destruir();
            call.resolve();
        });
    }

    /** Android 13+: pede para baixar o pacote de voz em português (para funcionar sem internet) */
    @PluginMethod
    public void baixarIdioma(PluginCall call) {
        main.post(() -> {
            if (Build.VERSION.SDK_INT >= 33 && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())) {
                SpeechRecognizer r = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
                try {
                    r.triggerModelDownload(intencao());
                } catch (Exception ignored) {
                }
                main.postDelayed(r::destroy, 2000);
                call.resolve(new JSObject().put("pedido", true));
            } else {
                call.resolve(new JSObject().put("pedido", false));
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        ativo = false;
        destruir();
    }

    private void criar() {
        destruir();
        Context ctx = getContext();
        noAparelho = false;
        if (!forcarNuvem && Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(ctx)) {
            rec = SpeechRecognizer.createOnDeviceSpeechRecognizer(ctx);
            noAparelho = true;
        } else {
            rec = SpeechRecognizer.createSpeechRecognizer(ctx);
        }
        rec.setRecognitionListener(new Ouvinte());
    }

    private void destruir() {
        if (rec != null) {
            try {
                rec.cancel();
                rec.destroy();
            } catch (Exception ignored) {
            }
            rec = null;
        }
    }

    private Intent intencao() {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, idioma);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
        // comandos são curtos: fecha a frase rápido depois que você para de falar
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 700);
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 500);
        return i;
    }

    private void ouvir() {
        if (!ativo || rec == null) return;
        frase++;
        try {
            rec.startListening(intencao());
        } catch (Exception e) {
            main.postDelayed(this::ouvir, 400);
        }
    }

    private void emitir(String texto, boolean fim) {
        JSObject o = new JSObject();
        o.put("texto", texto);
        o.put("final", fim);
        o.put("frase", frase);
        notifyListeners("texto", o);
    }

    private void aviso(String msg) {
        JSObject o = new JSObject();
        o.put("mensagem", msg);
        notifyListeners("aviso", o);
    }

    private class Ouvinte implements RecognitionListener {
        @Override
        public void onPartialResults(Bundle b) {
            ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (l != null && !l.isEmpty() && !l.get(0).trim().isEmpty()) emitir(l.get(0), false);
        }

        @Override
        public void onResults(Bundle b) {
            ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (l != null && !l.isEmpty()) emitir(l.get(0), true);
            main.postDelayed(VozLocalPlugin.this::ouvir, 30);
        }

        @Override
        public void onError(int erro) {
            if (!ativo) return;
            if (erro == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                ativo = false;
                aviso("Permissão do microfone negada.");
                return;
            }
            if (noAparelho && (erro == ERRO_IDIOMA_NAO_SUPORTADO || erro == ERRO_IDIOMA_INDISPONIVEL)) {
                // sem o pacote de português no aparelho: usa o reconhecimento online por enquanto
                forcarNuvem = true;
                aviso("Pacote de voz em português não instalado: usando reconhecimento online.");
                criar();
                main.postDelayed(VozLocalPlugin.this::ouvir, 100);
                return;
            }
            if (erro == SpeechRecognizer.ERROR_RECOGNIZER_BUSY || erro == SpeechRecognizer.ERROR_CLIENT) {
                criar();
                main.postDelayed(VozLocalPlugin.this::ouvir, 300);
                return;
            }
            // silêncio / não entendeu: volta a ouvir na hora
            boolean rapido = erro == SpeechRecognizer.ERROR_NO_MATCH || erro == SpeechRecognizer.ERROR_SPEECH_TIMEOUT;
            main.postDelayed(VozLocalPlugin.this::ouvir, rapido ? 30 : 500);
        }

        @Override public void onReadyForSpeech(Bundle b) {}
        @Override public void onBeginningOfSpeech() {}
        @Override public void onRmsChanged(float v) {}
        @Override public void onBufferReceived(byte[] bytes) {}
        @Override public void onEndOfSpeech() {}
        @Override public void onEvent(int i, Bundle b) {}
    }
}

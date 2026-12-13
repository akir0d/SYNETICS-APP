package com.dernierbastion.jeu;

import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Le pont du jeu avec Android (src/native.ts) :
 * - bouton Retour : le jeu decide (fermer un panneau, demander avant de quitter). Tant que le jeu
 *   n'ecoute pas encore (chargement), Retour met l'appli en arriere-plan, sans jamais la tuer ;
 * - pause / resume : le jeu coupe le son et sauvegarde (en plus de visibilitychange) ;
 * - quit() : appele par la fenetre « Quitter ? », une fois la partie sauvegardee.
 */
@CapacitorPlugin(name = "Bastion")
public class BastionPlugin extends Plugin {

    @Override
    public void load() {
        getActivity().getOnBackPressedDispatcher().addCallback(getActivity(), new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (hasListeners("back")) notifyListeners("back", new JSObject());
                else getActivity().moveTaskToBack(true);
            }
        });
    }

    @Override
    protected void handleOnPause() {
        notifyListeners("pause", new JSObject());
    }

    @Override
    protected void handleOnResume() {
        notifyListeners("resume", new JSObject());
    }

    @PluginMethod
    public void quit(PluginCall call) {
        call.resolve();
        getActivity().runOnUiThread(() -> getActivity().finish());
    }
}

package com.nimoff.panel

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(NimoOverlayPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}

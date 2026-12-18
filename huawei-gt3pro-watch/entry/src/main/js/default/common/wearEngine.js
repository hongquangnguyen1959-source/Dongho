/**
 * Huawei Wear Engine Lite Wearable P2P JS Adapter.
 * Replace this file with the official `wearengine.js` downloaded from
 * Huawei Developer Console (Wear Engine Lite Wearable SDK) before building in DevEco Studio.
 */
import wearEngine from '@system.wearEngine';

export class Builder {
  constructor() {
    this.description = '';
  }
  setDescription(desc) {
    this.description = desc;
  }
}

export class Message {
  constructor() {
    this.builder = new Builder();
  }
  getData() {
    return this.builder.description;
  }
}

export class P2pClient {
  constructor() {
    this.peerPkgName = '';
    this.peerFingerPrint = '';
  }

  setPeerPkgName(pkgName) {
    this.peerPkgName = pkgName;
  }

  setPeerFingerPrint(fingerprint) {
    this.peerFingerPrint = fingerprint;
  }

  ping(callback) {
    if (wearEngine && typeof wearEngine.ping === 'function') {
      wearEngine.ping({
        peerPkgName: this.peerPkgName,
        peerFingerPrint: this.peerFingerPrint,
        success: () => callback?.onSuccess?.(),
        fail: (err) => callback?.onFailure?.(err),
      });
    } else {
      callback?.onFailure?.('Wear Engine SDK not present');
    }
  }

  registerReceiver(callback) {
    if (wearEngine && typeof wearEngine.registerReceiver === 'function') {
      wearEngine.registerReceiver({
        peerPkgName: this.peerPkgName,
        peerFingerPrint: this.peerFingerPrint,
        success: () => callback?.onSuccess?.(),
        fail: (err) => callback?.onFailure?.(err),
        onReceiveMessage: (res) => {
          callback?.onReceiveMessage?.(res?.data ?? res);
        },
      });
    }
  }

  unregisterReceiver() {
    if (wearEngine && typeof wearEngine.unregisterReceiver === 'function') {
      wearEngine.unregisterReceiver({});
    }
  }

  send(message, callback) {
    if (wearEngine && typeof wearEngine.send === 'function') {
      wearEngine.send({
        peerPkgName: this.peerPkgName,
        peerFingerPrint: this.peerFingerPrint,
        data: message.getData(),
        success: () => callback?.onSuccess?.(),
        fail: (err) => callback?.onFailure?.(err),
      });
    }
  }
}

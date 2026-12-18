import vibrator from '@system.vibrator';
import brightness from '@system.brightness';
import app from '@system.app';
import { P2pClient, Message, Builder } from '../../common/wearEngine.js';

// Must match Android Companion package name & signing SHA-256 fingerprint
const PHONE_PKG_NAME = 'com.gtnavpro.companion';
const PHONE_FINGERPRINT = 'REPLACE_WITH_YOUR_ANDROID_APP_SHA256_FINGERPRINT';

export default {
  data: {
    clockText: '00:00',
    isConnected: false,
    statusLabel: 'Cho dien thoai...',
    isNavigating: false,
    iconType: 'straight',
    distanceText: '-- m',
    streetName: '',
    nextTurn: '',
    remainingDuration: '',
    remainingDistance: '',
    etaClock: '',
  },

  p2pClient: null,
  clockTimer: null,
  lastHapticId: 0,

  onInit() {
    this.updateClock();
    this.clockTimer = setInterval(() => {
      this.updateClock();
    }, 15000);
    this.initWearEngine();
  },

  onShow() {
    if (this.isNavigating) {
      this.setKeepAwake(true);
      this.drawManeuverArrow(this.iconType);
    }
  },

  onDestroy() {
    if (this.clockTimer) {
      clearInterval(this.clockTimer);
    }
    this.setKeepAwake(false);
    if (this.p2pClient) {
      this.p2pClient.unregisterReceiver();
    }
  },

  updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    this.clockText = `${hh}:${mm}`;
  },

  setKeepAwake(keepOn) {
    try {
      brightness.setKeepScreenOn({
        keepScreenOn: keepOn,
        success: () => {},
        fail: () => {},
      });
    } catch (e) {
      console.error('Brightness keepScreenOn error: ' + e);
    }
  },

  initWearEngine() {
    this.p2pClient = new P2pClient();
    this.p2pClient.setPeerPkgName(PHONE_PKG_NAME);
    this.p2pClient.setPeerFingerPrint(PHONE_FINGERPRINT);

    this.p2pClient.registerReceiver({
      onSuccess: () => {
        this.statusLabel = 'San sang ket noi';
      },
      onFailure: () => {
        this.statusLabel = 'Loi Wear Engine';
      },
      onReceiveMessage: (data) => {
        this.handleIncomingPacket(data);
      },
    });
  },

  handlePingPhone() {
    if (!this.p2pClient) return;
    this.statusLabel = 'Dang ket noi...';
    this.p2pClient.ping({
      onSuccess: () => {
        this.isConnected = true;
        this.statusLabel = 'Da ket noi dien thoai';
        this.triggerHaptic('start');
      },
      onFailure: () => {
        this.isConnected = false;
        this.statusLabel = 'Khong thay app dien thoai';
      },
    });
  },

  handleIncomingPacket(rawData) {
    try {
      const payload = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
      this.isConnected = true;
      this.statusLabel = 'Dang dan duong';

      if (payload.type === 'ping') {
        this.sendAck('pong');
        return;
      }

      if (payload.type === 'nav_stop') {
        this.isNavigating = false;
        this.statusLabel = 'Da ket noi';
        this.setKeepAwake(false);
        return;
      }

      if (payload.type === 'nav_update') {
        this.isNavigating = true;
        this.iconType = payload.icon || 'straight';
        this.distanceText = payload.distanceText || '-- m';
        this.streetName = payload.streetName || '';
        this.nextTurn = payload.nextTurn || '';
        this.remainingDuration = payload.remainingDuration || '';
        this.remainingDistance = payload.remainingDistance || '';
        this.etaClock = payload.etaClock || '';

        this.setKeepAwake(true);
        setTimeout(() => {
          this.drawManeuverArrow(this.iconType);
        }, 40);

        if (payload.haptic && payload.hapticId && payload.hapticId !== this.lastHapticId) {
          this.lastHapticId = payload.hapticId;
          this.triggerHaptic(payload.haptic);
        }
      }
    } catch (err) {
      console.error('Failed to parse nav packet: ' + err);
    }
  },

  sendAck(status) {
    if (!this.p2pClient) return;
    const builder = new Builder();
    builder.setDescription(JSON.stringify({ type: status, model: 'Huawei Watch GT 3 Pro' }));
    const msg = new Message();
    msg.builder = builder;
    this.p2pClient.send(msg, {
      onSuccess: () => {},
      onFailure: () => {},
    });
  },

  triggerHaptic(pattern) {
    // Huawei Watch GT 3 Pro vibration convention:
    // right = 1 short buzz, left = 2 short buzzes, arrive = long buzz
    if (pattern === 'left') {
      vibrator.vibrate({ mode: 'short' });
      setTimeout(() => {
        vibrator.vibrate({ mode: 'short' });
      }, 220);
    } else if (pattern === 'arrive') {
      vibrator.vibrate({ mode: 'long' });
    } else {
      vibrator.vibrate({ mode: 'short' });
    }
  },

  drawManeuverArrow(type) {
    const el = this.$refs.arrowCanvas;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, 120, 120);
    ctx.strokeStyle = '#10B981';
    ctx.fillStyle = '#10B981';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    if (type === 'left' || type === 'sharp-left') {
      ctx.moveTo(80, 102);
      ctx.lineTo(80, 46);
      ctx.lineTo(30, 46);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(46, 26);
      ctx.lineTo(24, 46);
      ctx.lineTo(46, 66);
      ctx.stroke();
    } else if (type === 'right' || type === 'sharp-right') {
      ctx.moveTo(40, 102);
      ctx.lineTo(40, 46);
      ctx.lineTo(90, 46);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(74, 26);
      ctx.lineTo(96, 46);
      ctx.lineTo(74, 66);
      ctx.stroke();
    } else if (type === 'slight-left') {
      ctx.moveTo(76, 104);
      ctx.lineTo(76, 62);
      ctx.lineTo(34, 24);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(32, 52);
      ctx.lineTo(30, 22);
      ctx.lineTo(60, 24);
      ctx.stroke();
    } else if (type === 'slight-right') {
      ctx.moveTo(44, 104);
      ctx.lineTo(44, 62);
      ctx.lineTo(86, 24);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(60, 24);
      ctx.lineTo(90, 22);
      ctx.lineTo(88, 52);
      ctx.stroke();
    } else if (type === 'uturn') {
      ctx.moveTo(84, 102);
      ctx.lineTo(84, 42);
      ctx.arc(60, 42, 24, 0, Math.PI, true);
      ctx.lineTo(36, 86);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(20, 70);
      ctx.lineTo(36, 90);
      ctx.lineTo(52, 70);
      ctx.stroke();
    } else if (type === 'roundabout') {
      ctx.arc(60, 60, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(60, 108);
      ctx.lineTo(60, 84);
      ctx.moveTo(60, 36);
      ctx.lineTo(60, 16);
      ctx.moveTo(46, 28);
      ctx.lineTo(60, 12);
      ctx.lineTo(74, 28);
      ctx.stroke();
    } else if (type === 'arrive') {
      ctx.arc(60, 48, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(60, 70);
      ctx.lineTo(60, 104);
      ctx.stroke();
    } else {
      // straight / depart / merge
      ctx.moveTo(60, 104);
      ctx.lineTo(60, 22);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(36, 44);
      ctx.lineTo(60, 18);
      ctx.lineTo(84, 44);
      ctx.stroke();
    }
  },

  handleSwipe(e) {
    if (e.direction === 'right') {
      this.setKeepAwake(false);
      app.terminate();
    }
  },
};

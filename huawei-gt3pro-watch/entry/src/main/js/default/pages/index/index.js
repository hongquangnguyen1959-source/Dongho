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
    statusLabel: 'Vuot phai de thoat',
    isNavigating: false,
    viewMode: 'map', // 'map' (heading-up vector mini-map) | 'arrow' (giant turn arrow)
    iconType: 'straight',
    distanceText: '-- m',
    streetName: '',
    nextTurn: '',
    remainingDuration: '',
    remainingDistance: '',
    etaClock: '',
    progress: 0,
    headingDeg: 0,
    miniMapPoints: [], // [[x, y], ...] normalized in [-100..100] heading-up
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
      this.renderCanvas();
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
      console.error('Brightness error: ' + e);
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
        this.statusLabel = 'Kiem tra quyen Wear Engine';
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
        this.statusLabel = 'Hay mo GT Nav Pro tren Android';
      },
    });
  },

  handleToggleView() {
    if (!this.isNavigating) return;
    this.viewMode = this.viewMode === 'map' ? 'arrow' : 'map';
    this.renderCanvas();
  },

  handleIncomingPacket(rawData) {
    try {
      const payload = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
      this.isConnected = true;

      if (payload.type === 'ping') {
        this.sendAck('pong');
        return;
      }

      if (payload.type === 'nav_stop') {
        this.isNavigating = false;
        this.statusLabel = 'Da ket thuc lo trinh';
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
        this.progress = typeof payload.progress === 'number' ? payload.progress : 0;
        this.headingDeg = typeof payload.headingDeg === 'number' ? payload.headingDeg : 0;
        if (Array.isArray(payload.miniMap)) {
          this.miniMapPoints = payload.miniMap;
        }

        this.setKeepAwake(true);
        setTimeout(() => {
          this.renderCanvas();
        }, 30);

        if (payload.haptic && payload.hapticId && payload.hapticId !== this.lastHapticId) {
          this.lastHapticId = payload.hapticId;
          this.triggerHaptic(payload.haptic);
        }
      }
    } catch (err) {
      console.error('Parse packet error: ' + err);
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

  renderCanvas() {
    const el = this.$refs.navCanvas;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;

    const W = 466;
    const H = 466;
    const CX = 233;
    const CY = 242;

    // Pure OLED black backdrop
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);

    // Outer circular progress ring
    ctx.beginPath();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 7;
    ctx.arc(233, 233, 226, 0, Math.PI * 2);
    ctx.stroke();

    if (this.progress > 0) {
      const startAngle = -Math.PI / 2;
      const endAngle = startAngle + Math.PI * 2 * Math.min(1, Math.max(0, this.progress));
      ctx.beginPath();
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 7;
      ctx.arc(233, 233, 226, startAngle, endAngle);
      ctx.stroke();
    }

    if (this.viewMode === 'map') {
      this.drawMiniRouteMap(ctx, CX, CY);
    } else {
      this.drawGiantManeuverArrow(ctx, CX, CY, this.iconType);
    }
  },

  /** Draws a heading-up live street polyline mini-map on the 466x466 circular screen */
  drawMiniRouteMap(ctx, cx, cy) {
    // Subtle dark slate radar rings (100m & 250m scale reference)
    ctx.strokeStyle = '#17202e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 152, 0, Math.PI * 2);
    ctx.stroke();

    // Crosshair road grid lines
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 170, cy);
    ctx.lineTo(cx + 170, cy);
    ctx.moveTo(cx, cy - 135);
    ctx.lineTo(cx, cy + 125);
    ctx.stroke();

    // Draw live heading-up route polyline sent from phone
    const pts = this.miniMapPoints;
    if (pts && pts.length >= 2) {
      const scale = 1.48; // Maps [-100..100] to ~[-148px..148px]

      // Outer route glow
      ctx.beginPath();
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < pts.length; i++) {
        const px = cx + pts[i][0] * scale;
        const py = cy + pts[i][1] * scale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Inner bright cobalt route core
      ctx.beginPath();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < pts.length; i++) {
        const px = cx + pts[i][0] * scale;
        const py = cy + pts[i][1] * scale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Next turn / endpoint dot
      const last = pts[pts.length - 1];
      ctx.beginPath();
      ctx.fillStyle = '#10b981';
      ctx.arc(cx + last[0] * scale, cy + last[1] * scale, 10, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Fallback straight guidance line if mini-map points not yet received
      ctx.beginPath();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.moveTo(cx, cy + 50);
      ctx.lineTo(cx, cy - 95);
      ctx.stroke();
    }

    // Center Rider Position Halo & Directional Chevron (Always pointing UP in heading-up mode)
    ctx.beginPath();
    ctx.fillStyle = '#0c4a6e';
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.fillStyle = '#ffffff';
    ctx.moveTo(cx, cy - 18);
    ctx.lineTo(cx + 15, cy + 14);
    ctx.lineTo(cx, cy + 7);
    ctx.lineTo(cx - 15, cy + 14);
    ctx.closePath();
    ctx.fill();
  },

  /** Draws giant high-contrast emerald turn arrow in Big Arrow mode */
  drawGiantManeuverArrow(ctx, cx, cy, type) {
    ctx.save();
    ctx.translate(cx - 60, cy - 60);
    ctx.strokeStyle = '#10B981';
    ctx.fillStyle = '#10B981';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    if (type === 'left' || type === 'sharp-left') {
      ctx.moveTo(84, 106);
      ctx.lineTo(84, 46);
      ctx.lineTo(28, 46);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(46, 24);
      ctx.lineTo(22, 46);
      ctx.lineTo(46, 68);
      ctx.stroke();
    } else if (type === 'right' || type === 'sharp-right') {
      ctx.moveTo(36, 106);
      ctx.lineTo(36, 46);
      ctx.lineTo(92, 46);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(74, 24);
      ctx.lineTo(98, 46);
      ctx.lineTo(74, 68);
      ctx.stroke();
    } else if (type === 'slight-left') {
      ctx.moveTo(78, 106);
      ctx.lineTo(78, 62);
      ctx.lineTo(32, 22);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(30, 52);
      ctx.lineTo(28, 20);
      ctx.lineTo(60, 22);
      ctx.stroke();
    } else if (type === 'slight-right') {
      ctx.moveTo(42, 106);
      ctx.lineTo(42, 62);
      ctx.lineTo(88, 22);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(60, 22);
      ctx.lineTo(92, 20);
      ctx.lineTo(90, 52);
      ctx.stroke();
    } else if (type === 'uturn') {
      ctx.moveTo(86, 104);
      ctx.lineTo(86, 42);
      ctx.arc(60, 42, 26, 0, Math.PI, true);
      ctx.lineTo(34, 88);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(18, 70);
      ctx.lineTo(34, 92);
      ctx.lineTo(50, 70);
      ctx.stroke();
    } else if (type === 'roundabout') {
      ctx.arc(60, 60, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(60, 110);
      ctx.lineTo(60, 86);
      ctx.moveTo(60, 34);
      ctx.lineTo(60, 14);
      ctx.moveTo(44, 28);
      ctx.lineTo(60, 10);
      ctx.lineTo(76, 28);
      ctx.stroke();
    } else if (type === 'arrive') {
      ctx.arc(60, 46, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(60, 70);
      ctx.lineTo(60, 108);
      ctx.stroke();
    } else {
      ctx.moveTo(60, 108);
      ctx.lineTo(60, 20);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(34, 44);
      ctx.lineTo(60, 16);
      ctx.lineTo(86, 44);
      ctx.stroke();
    }
    ctx.restore();
  },

  handleSwipe(e) {
    if (e.direction === 'right') {
      this.setKeepAwake(false);
      app.terminate();
    }
  },
};

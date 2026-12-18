/**
 * Селфи прямо в программе (фронтальная камера): человек видит себя как в зеркале — и снимок сохраняется ровно таким,
 * каким был на экране. Камера телефона через «выбрать файл» сохраняет селфи развёрнутым («как видят другие»),
 * и лицо на фото выглядит непривычно — поэтому снимаем сами.
 * emits: shot(File JPEG), close, fallback — камеру не открыть (нет доступа / браузер не умеет): снять камерой телефона.
 */
export const canSelfie = () => !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

export default {
  name: 'SelfieCamera',
  props: { max: { type: Number, default: 1200 }, quality: { type: Number, default: 0.88 } },
  emits: ['shot', 'close', 'fallback'],
  template: `
    <div class="selfie" role="dialog" aria-modal="true" aria-label="Фото с камеры">
      <div class="selfie__stage">
        <video v-show="!still" ref="video" class="selfie__video" autoplay playsinline muted></video>
        <img v-if="still" :src="still" class="selfie__still" alt="Снимок">
        <i v-if="!still && live" class="selfie__oval" aria-hidden="true"></i>
        <p v-if="!live && !error" class="selfie__msg">Включаю камеру…</p>
        <p v-if="error" class="selfie__msg selfie__msg--err">{{ error }}</p>
      </div>
      <div class="selfie__bar">
        <template v-if="still">
          <button type="button" class="selfie__btn" @click="retake">Переснять</button>
          <button type="button" class="selfie__btn selfie__btn--ok" @click="use">Подходит</button>
        </template>
        <template v-else>
          <button type="button" class="selfie__btn" @click="close">Отмена</button>
          <button v-if="live" type="button" class="selfie__shoot" aria-label="Снять" @click="snap"><i></i></button>
          <button v-else-if="error" type="button" class="selfie__btn selfie__btn--ok" @click="fallback">Камера телефона</button>
          <span v-else class="selfie__btn selfie__btn--gap"></span>
        </template>
      </div>
    </div>
  `,
  data: () => ({ live: false, still: '', error: '' }),
  async mounted() {
    document.body.classList.add('selfie-open');
    this.onKey = (e) => { if (e.key === 'Escape') this.close(); };
    window.addEventListener('keydown', this.onKey);
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
      if (this.gone) { this.stop(); return; }
      const v = this.$refs.video;
      v.srcObject = this.stream;
      await v.play().catch(() => {});
      if (!v.videoWidth) await new Promise((ok) => v.addEventListener('loadedmetadata', ok, { once: true }));
      this.live = true;
    } catch (e) {
      this.error = e && e.name === 'NotAllowedError'
        ? 'Нет доступа к камере. Разрешите камеру для этого сайта в настройках браузера или снимите камерой телефона.'
        : 'Камеру не удалось включить. Снимите камерой телефона или выберите готовое фото.';
    }
  },
  beforeUnmount() {
    this.gone = true;
    this.stop();
    document.body.classList.remove('selfie-open');
    window.removeEventListener('keydown', this.onKey);
  },
  methods: {
    stop() { (this.stream?.getTracks() || []).forEach((t) => t.stop()); this.stream = null; },
    /** Кадр — как на экране: отражён по горизонтали (экран показывает зеркало). */
    snap() {
      const v = this.$refs.video;
      const w0 = v.videoWidth, h0 = v.videoHeight;
      if (!w0 || !h0) return;
      const k = Math.min(1, this.max / Math.max(w0, h0));
      const c = document.createElement('canvas');
      c.width = Math.round(w0 * k);
      c.height = Math.round(h0 * k);
      const g = c.getContext('2d');
      g.translate(c.width, 0);
      g.scale(-1, 1);
      g.drawImage(v, 0, 0, c.width, c.height);
      this.canvas = c;
      this.still = c.toDataURL('image/jpeg', this.quality);
    },
    retake() { this.still = ''; this.canvas = null; },
    async use() {
      const blob = await new Promise((ok) => this.canvas.toBlob(ok, 'image/jpeg', this.quality));
      if (!blob) { this.error = 'Снимок не получился — попробуйте ещё раз'; this.retake(); return; }
      this.stop();
      this.$emit('shot', new File([blob], 'selfie.jpg', { type: 'image/jpeg' }));
    },
    close() { this.stop(); this.$emit('close'); },
    fallback() { this.stop(); this.$emit('fallback'); },
  },
};

class MieMie extends HTMLElement {
  connectedCallback() {
    const initialImage = this.querySelector(':scope > img[data-pose]');
    if (!initialImage && this.childElementCount) return;
    const pose = this.getAttribute('pose') || 'wave';
    const pictures = pose === 'walk' ? ['step-a', 'step-b'] : [pose];
    const pivot = document.createElement('span');
    pivot.className = 'mie-pivot';
    for (const picture of pictures) {
      const image = initialImage || document.createElement('img');
      if (!initialImage) image.src = this.dataset.image || 'assets/miemie/' + picture + '.webp';
      image.alt = '';
      image.width = image.height = 512;
      pivot.append(image);
    }
    if (pose === 'project') {
      pivot.insertAdjacentHTML('beforeend', '<svg class="machine-wheel" viewBox="0 0 100 100" aria-hidden="true"><g><path d="M50 20v19m26 27-16-9m-35 8 16-9" fill="none" stroke="#65533c" stroke-width="8" stroke-linecap="round"/></g></svg>');
    }
    const strokes = {
      wave: '<g class="wave-lines"><path d="m17 35-2-1m4-2-1-2"/></g>',
      study: '<g class="tea-steam"><path d="M59 52q-2-2 0-4t0-4m2 7q1-2 0-3"/></g><path class="page-lift" d="M43 43q8-7 15-6l-12 6" fill="#e5d5af"/>',
      console: '<g class="crt-lines" transform="rotate(7 63 41)"><path d="m60 38 2 .2m-2 2 5 .2m-5 2 3 .2"/></g><path class="key-tap" d="m48 53 3 .3m2-1 2 .3"/>',
      ribbon: '<g class="ribbon-tick"><path d="m52 26 1-2m4 1 2-1m-1 5 2 1"/></g>',
      toolbox: '<path class="pencil-trace" d="m40 63 4-1 2 .6 3-1m-9 4 4-.8 2 .2"/>'
    };
    if (strokes[pose]) {
      const joint = pivot.querySelector('img').cloneNode(false);
      joint.className = 'pose-joint';
      pivot.append(joint);

      pivot.insertAdjacentHTML('beforeend','<svg class="pose-marks" viewBox="0 0 100 100" aria-hidden="true">'+strokes[pose]+'</svg>');
    }
    this.append(pivot);
    this.setAttribute('role', 'img');
    this.setAttribute('aria-label', {study:'咩咩坐在书桌后翻书',console:'咩咩在操作台前敲键盘',ribbon:'咩咩把奖章挂上展架',toolbox:'咩咩坐在工具箱旁画草图',walk:'咩咩沿着小路行走',project:'咩咩在操作放映机',read:'咩咩坐着翻书',wave:'咩咩挥手问好',observe:'咩咩拿着放大镜观察'}[pose]);
  }
  react() {
    this.getAnimations().forEach(animation => animation.cancel());
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.animate([{transform:'rotate(0)'},{transform:'rotate(-5deg) translateY(-5px)',offset:.4},{transform:'rotate(0)'}], {duration:600});
    }
  }
}
customElements.define('mie-mie', MieMie);


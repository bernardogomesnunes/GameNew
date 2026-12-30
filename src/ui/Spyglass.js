import * as THREE from 'three';

/**
 * What a spyglass puts over the picture (LAUNCH-40): the dark round of the
 * tube, and a name and a distance on each place in the glass.
 */
export class SpyglassUI {
  constructor(root) {
    this.root = root;
    this.el = null;
    this.tags = [];
    this.at = new THREE.Vector3();
  }

  open() {
    if (this.el) return;
    this.el = document.createElement('div');
    this.el.id = 'spyglass';
    this.el.innerHTML = '<div class="sg-lens"></div><div class="sg-tags"></div><div class="sg-line"></div>';
    this.root.appendChild(this.el);
    this.tags = [];
    document.body.classList.add('spyglass');
  }

  close() {
    this.el?.remove();
    this.el = null;
    this.tags = [];
    document.body.classList.remove('spyglass');
  }

  /**
   * @param marks  [{ x, y, z, name, far, known, held }]: `held` 0 to 1, how long it has been in the middle
 
   */
  update(marks, camera, line) {
    if (!this.el) return;
    const w = this.el.clientWidth, h = this.el.clientHeight, box = this.el.querySelector('.sg-tags');
    while (this.tags.length < marks.length) {
      const t = document.createElement('div');
      t.className = 'sg-tag';
      t.innerHTML = '<b></b><i></i><u></u>';
      box.appendChild(t);
      this.tags.push(t);
    }
    const r = Math.min(w, h) * 0.46;
    this.tags.forEach((t, i) => {
      const m = marks[i];
      let show = false;
      if (m) {
        const p = this.at.set(m.x, m.y, m.z).project(camera), x = (p.x + 1) * w / 2, y = (1 - p.y) * h / 2;
        show = p.z < 1 && Math.hypot(x - w / 2, y - h / 2) < r;
        if (show) {
          t.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${(y - 8).toFixed(1)}px)`;
          const far = `${Math.round(m.far)} blocks`;
          if (t.firstChild.textContent !== m.name) t.firstChild.textContent = m.name;
          if (t.children[1].textContent !== far) t.children[1].textContent = far;
          t.classList.toggle('known', !!m.known);
          t.lastChild.style.width = `${Math.round((m.known ? 0 : m.held) * 100)}%`;
        }
      }
      t.hidden = !show;
    });
    const l = this.el.querySelector('.sg-line');
    if (l.textContent !== line) l.textContent = line;
  }
}

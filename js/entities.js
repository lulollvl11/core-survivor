class Particle {
  constructor(x, y, vx, vy, color, life, size = 3) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.color = color; this.life = life; this.maxLife = life; this.size = size;
  }
  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
  }
  draw(ctx) {
    ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

class Projectile {
  constructor(opts) {
    this.x = opts.x;
    this.y = opts.y;
    this.vx = opts.vx;
    this.vy = opts.vy;
    this.dmg = opts.dmg;
    this.radius = opts.radius || 5;
    this.color = opts.color || '#00e5ff';
    this.pierce = opts.pierce || 1;
    this.life = opts.life || 1.8;
    this.fromEnemy = !!opts.fromEnemy;
    this.homing = !!opts.homing;
    this.hitSet = new Set();
  }
  update(dt, enemies) {
    if (this.homing && !this.fromEnemy && enemies && enemies.length > 0) {
      let nearest = null, bestD = 320;
      for (const e of enemies) {
        const d = Math.hypot(e.x - this.x, e.y - this.y);
        if (d < bestD) { bestD = d; nearest = e; }
      }
      if (nearest) {
        const ang = Math.atan2(nearest.y - this.y, nearest.x - this.x);
        const spd = Math.hypot(this.vx, this.vy);
        this.vx += (Math.cos(ang) * spd - this.vx) * 6 * dt;
        this.vy += (Math.sin(ang) * spd - this.vy) * 6 * dt;
      }
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
  }
  draw(ctx) {
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

class Enemy {
  constructor(x, y, type, scale = 1) {
    this.id = Math.random();
    this.x = x;
    this.y = y;
    this.type = type; // 'chaser' | 'splitter' | 'mini' | 'shooter' | 'boss'
    this.shootTimer = 1.8;

    if (type === 'boss') {
      this.radius = 34;
      this.hp = Math.round(520 * scale);
      this.speed = 62;
      this.color = '#ff3b5c';
      this.xp = 45;
      this.credits = 35;
    } else if (type === 'splitter') {
      this.radius = 20;
      this.hp = Math.round(55 * scale);
      this.speed = 95;
      this.color = '#b5179e';
      this.xp = 8;
      this.credits = 6;
    } else if (type === 'mini') {
      this.radius = 11;
      this.hp = Math.round(20 * scale);
      this.speed = 148;
      this.color = '#f72585';
      this.xp = 3;
      this.credits = 2;
    } else if (type === 'shooter') {
      this.radius = 16;
      this.hp = Math.round(42 * scale);
      this.speed = 82;
      this.color = '#ff9f1c';
      this.xp = 7;
      this.credits = 5;
    } else {
      this.radius = 14;
      this.hp = Math.round(28 * scale);
      this.speed = 118;
      this.color = '#ff5964';
      this.xp = 4;
      this.credits = 3;
    }
    this.maxHp = this.hp;
  }

  update(dt, player, enemyBullets) {
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    this.x += (dx / dist) * this.speed * dt;
    this.y += (dy / dist) * this.speed * dt;

    if (this.type === 'shooter' || this.type === 'boss') {
      this.shootTimer -= dt;
      if (this.shootTimer <= 0) {
        this.shootTimer = this.type === 'boss' ? 1.5 : 2.6;
        const count = this.type === 'boss' ? 5 : 1;
        const baseAng = Math.atan2(dy, dx);
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) / 2) * 0.22;
          const a = baseAng + offset;
          enemyBullets.push(new Projectile({
            x: this.x, y: this.y,
            vx: Math.cos(a) * 210, vy: Math.sin(a) * 210,
            dmg: 14, radius: 5, color: '#ff3b5c', life: 3.2, fromEnemy: true
          }));
        }
      }
    }
  }

  draw(ctx) {
    ctx.fillStyle = this.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = this.type === 'boss' ? 3 : 1.5;
    ctx.beginPath();
    if (this.type === 'splitter' || this.type === 'boss') {
      const sides = this.type === 'boss' ? 6 : 4;
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const px = this.x + Math.cos(a) * this.radius;
        const py = this.y + Math.sin(a) * this.radius;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else {
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    if (this.type === 'boss') {
      const w = 56;
      ctx.fillStyle = '#111';
      ctx.fillRect(this.x - w / 2, this.y - this.radius - 12, w, 5);
      ctx.fillStyle = '#ff3b5c';
      ctx.fillRect(this.x - w / 2, this.y - this.radius - 12, w * Math.max(0, this.hp / this.maxHp), 5);
    }
  }
}

class Pickup {
  constructor(x, y, kind, value = 1) {
    this.x = x; this.y = y;
    this.kind = kind; // 'xp' | 'credit' | 'supply'
    this.value = value;
    this.radius = kind === 'supply' ? 14 : 6;
  }
  draw(ctx) {
    if (this.kind === 'supply') {
      ctx.fillStyle = '#2ec4b6';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.fillRect(this.x - 10, this.y - 10, 20, 20);
      ctx.strokeRect(this.x - 10, this.y - 10, 20, 20);
      ctx.fillStyle = '#fff';
      ctx.fillRect(this.x - 2, this.y - 6, 4, 12);
      ctx.fillRect(this.x - 6, this.y - 2, 12, 4);
    } else {
      ctx.fillStyle = this.kind === 'credit' ? '#ff9f1c' : '#00e5ff';
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

"use strict";

const PerformanceWindRose = (() => {
  const size = 400;
  const center = size / 2;
  const runwayRadius = 118;
  const windRadius = 175;
  const runwayColor = "#b9edaa";
  const windColor = "#ffca84";
  const radians = (degrees) => degrees * Math.PI / 180;
  const runwayNumber = (heading) => String(Math.round(heading / 10) % 36 || 36).padStart(2, "0");
  const arrowLength = (speed, maxSpeed) => 26 + 22 * speed / maxSpeed;

  function draw(canvas, heading, windFrom, speed, maxSpeed) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(canvas.width / size, 0, 0, canvas.height / size, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.translate(center, center);

    const circle = (radius, fill, stroke, weight = 1) => {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, radians(360));
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = weight;
        ctx.stroke();
      }
    };
    const text = (value, x, y, font, color) => {
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(value, x, y);
    };

    const plate = ctx.createRadialGradient(0, -16, 8, 0, 0, 193);
    plate.addColorStop(0, "#244d47");
    plate.addColorStop(.76, "#163b36");
    plate.addColorStop(1, "#0b201d");
    circle(193, plate, "#4a7165");
    circle(189, null, "#263f39");
    circle(windRadius, null, "#43655b");
    ctx.setLineDash([2, 4]);
    circle(runwayRadius, null, "#55776c");
    ctx.setLineDash([]);

    const cardinals = { 0: "N", 90: "E", 180: "S", 270: "O" };
    for (let bearing = 0; bearing < 360; bearing += 5) {
      const cardinal = cardinals[bearing];
      const labelled = bearing % 30 === 0;
      const angle = radians(bearing);
      const inner = labelled ? 169 : bearing % 10 === 0 ? 175 : 180;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, -185);
      ctx.lineTo(0, -inner);
      ctx.lineWidth = labelled ? 1.65 : 1;
      ctx.strokeStyle = labelled ? "#bfd4c7" : "#6e8f83";
      ctx.stroke();
      ctx.restore();
      if (labelled) {
        text(cardinal || String(bearing / 10).padStart(2, "0"), 149 * Math.sin(angle), -149 * Math.cos(angle),
          cardinal ? "700 18px system-ui" : "500 12px ui-monospace, monospace", cardinal ? "#e5f4e9" : "#a8c2b5");
      }
    }

    ctx.save();
    ctx.rotate(radians(heading));
    ctx.shadowColor = "#091714";
    ctx.shadowBlur = 13;
    ctx.fillStyle = "#141d1e";
    ctx.fillRect(-21, -98, 42, 196);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#829a92";
    ctx.lineWidth = 1.1;
    ctx.strokeRect(-21, -98, 42, 196);
    ctx.fillStyle = "#dce9e2";
    ctx.fillRect(-16, -89, 1, 178);
    ctx.fillRect(15, -89, 1, 178);
    for (let y = -54; y <= 47; y += 14) ctx.fillRect(-.9, y, 1.8, 8);
    for (const end of [0, 180]) {
      ctx.save();
      ctx.rotate(radians(end));
      for (let stripe = -11.5; stripe <= 12; stripe += 4.5) ctx.fillRect(stripe, 80, 2.5, 12);
      text(runwayNumber(heading + end), 0, 68, "700 16px ui-monospace, monospace", "#f7faf6");
      ctx.restore();
    }
    ctx.translate(0, -runwayRadius);
    circle(10, runwayColor, "#0b2920", 2);
    ctx.fillStyle = "#193d2d";
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.lineTo(4, 3.5);
    ctx.lineTo(-4, 3.5);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.rotate(radians(windFrom));
    const arrowTip = -windRadius + arrowLength(speed, maxSpeed);
    ctx.globalAlpha = speed === 0 ? .7 : 1;
    ctx.strokeStyle = windColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, -windRadius + 6);
    ctx.lineTo(0, arrowTip - 7);
    ctx.stroke();
    ctx.fillStyle = windColor;
    ctx.beginPath();
    ctx.moveTo(0, arrowTip);
    ctx.lineTo(-8, arrowTip - 12);
    ctx.lineTo(8, arrowTip - 12);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.translate(0, -windRadius);
    circle(9.5, "#3c2b1d", windColor, 2);
    circle(3, windColor);
    ctx.restore();
  }

  function enableControls(canvas, runway, wind, speed) {
    let drag;
    let wheelTarget;
    const pointerPosition = (event) => {
      const bounds = canvas.getBoundingClientRect();
      return {
        x: (event.clientX - bounds.left) * size / bounds.width - center,
        y: (event.clientY - bounds.top) * size / bounds.height - center
      };
    };
    const setHeading = (input, angle) => {
      input.value = (angle + 360) % 360;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const setAngle = ({ x, y }) => {
      if (Math.hypot(x, y) < 20) return;
      const angle = Math.round(Math.atan2(x, -y) * 180 / Math.PI);
      setHeading(drag.input, angle);
    };
    const markerAt = ({ x, y }) => {
      const direction = radians(wind.valueAsNumber);
      const across = x * Math.cos(direction) + y * Math.sin(direction);
      const along = y * Math.cos(direction) - x * Math.sin(direction) + windRadius;
      const onArrow = Math.abs(across) <= 11 && along >= -11 && along <= arrowLength(speed.valueAsNumber, Number(speed.max)) + 4;
      if (onArrow) return wind;

      const heading = radians(runway.valueAsNumber);
      const distance = Math.hypot(x - runwayRadius * Math.sin(heading), y + runwayRadius * Math.cos(heading));
      return distance <= 14 ? runway : null;
    };

    canvas.addEventListener("pointerdown", (event) => {
      wheelTarget = undefined;
      if (drag || event.button !== 0) return;
      const position = pointerPosition(event);
      const radius = Math.hypot(position.x, position.y);
      if (radius < 82 || radius > 195) return;
      event.preventDefault();
      const outerRing = radius >= (runwayRadius + windRadius) / 2;
      drag = { input: markerAt(position) ?? (outerRing ? wind : runway), pointer: event.pointerId };
      canvas.setPointerCapture(event.pointerId);
      setAngle(position);
    });
    canvas.addEventListener("pointermove", (event) => {
      wheelTarget = undefined;
      if (drag?.pointer === event.pointerId) setAngle(pointerPosition(event));
    });
    canvas.addEventListener("pointerleave", () => { wheelTarget = undefined; });
    canvas.addEventListener("lostpointercapture", (event) => {
      if (drag?.pointer === event.pointerId) drag = undefined;
    });
    canvas.addEventListener("wheel", (event) => {
      if (drag || event.ctrlKey || !event.deltaY || !event.cancelable) return;
      const input = wheelTarget ?? markerAt(pointerPosition(event));
      if (!input) return;
      event.preventDefault();
      // Retain the selected marker while it rotates away from the stationary pointer.
      wheelTarget = input;
      setHeading(input, input.valueAsNumber + (event.deltaY < 0 ? 1 : -1));
    }, { passive: false });
  }

  return { draw, enableControls, runwayNumber };
})();

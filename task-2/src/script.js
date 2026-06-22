import "./style.css";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(SplitText);

const spotlightSection = document.querySelector(".spotlight");
const marqueeStrip = document.querySelector(".spotlight-marquee");
const marqueeTrack = document.querySelector(".spotlight-marquee-track");

const config = {
  marqueeScrollSpeed: 100,
  stripFollowEase: 0.05,
  stripEdgeInset: 175,
  contentRiskRate: 0.85,
  riseTopGap: 100,
  liftHeadStart: 125,
  wakeStrength: 2.5,
  wakeReach: 125,
  lineSettleEase: 0.09,
};

const sourceItems = Array.from(marqueeTrack.children);

const oneSetWidth = sourceItems.reduce(
  (sum, item) => sum + item.offsetWidth,
  0,
);

const setsNeeded = Math.ceil(window.innerWidth / oneSetWidth) + 1;

for (let copy = 0; copy < setsNeeded; copy++) {
  sourceItems.forEach((item) => marqueeTrack.appendChild(item.cloneNode(true)));
}

gsap.to(marqueeTrack, {
  x: `-=${oneSetWidth}`,
  duration: oneSetWidth / config.marqueeScrollSpeed,
  ease: "none",
  repeat: -1,
  modifiers: {
    x: (x) => `${gsap.utils.wrap(-oneSetWidth, 0, parseFloat(x))}px`,
  },
});

let stripeBaseTop = 0;
let stripeHeight = 0;
let sectionHeight = 0;
let stripeRestCenterY = 0;
let contentTopAtRest = 0;

let stripeTargetY = 0;
let stripeCurrentY = 0;
let stripePrevY = 0;
let hasPointerMoved = false;

let textLines = [];

function measureGeometry() {
  sectionHeight = spotlightSection.getBoundingClientRect().height;
  stripeBaseTop = marqueeStrip.offsetTop;
  stripeHeight = marqueeStrip.offsetHeight;

  stripeRestCenterY = config.stripEdgeInset;

  let blockTop = Infinity;

  textLines.forEach((line) => {
    let y = 0;
    let node = line.el;

    while (node && node !== spotlightSection) {
      y += node.offsetTop;
      node = node.offsetParent;
    }

    line.restCenterY = y + line.el.offsetHeight / 2;

    blockTop = Math.min(blockTop, line.restCenterY - line.el.offsetHeight / 2);
  });

  contentTopAtRest = isFinite(blockTop) ? blockTop : sectionHeight * 0.4;

  if (!hasPointerMoved) {
    const restY = config.stripEdgeInset - stripeBaseTop - stripeHeight / 2;
    stripeTargetY = restY;
    stripeCurrentY = restY;
    stripePrevY = restY;
  }
}

const splitTargets = gsap.utils.toArray(
  ".spotlight-content-wrapper h1, .spotlight-content-wrapper h3 , .spotlight-copy p",
);

splitTargets.forEach((element) => {
  SplitText.create(element, {
    type: "lines",
    linesClass: "line",
    onSplit(instance) {
      textLines = textLines.filter((line) => line.source !== element);
      instance.lines.forEach((lineEl) => {
        textLines.push({
          el: lineEl,
          restCenterY: 0,
          currentY: 0,
          source: element,
        });
      });

      measureGeometry();
    },
  });
});

window.addEventListener("resize", measureGeometry);

spotlightSection.addEventListener("mousemove", (event) => {
  hasPointerMoved = true;

  const bounds = spotlightSection.getBoundingClientRect();
  const cursorY = event.clientY - bounds.top;

  const wantedY = cursorY - stripeBaseTop - stripeHeight / 2;
  const highestY = config.stripEdgeInset - stripeBaseTop - stripeHeight / 2;

  const lowestY =
    sectionHeight - config.stripEdgeInset - stripeBaseTop - stripeHeight / 2;

  stripeTargetY = gsap.utils.clamp(highestY, lowestY, wantedY);
});

gsap.ticker.add(() => {
  stripeCurrentY += (stripeTargetY - stripeCurrentY) * config.stripFollowEase;

  gsap.set(marqueeStrip, { y: stripeCurrentY });

  const stripeCenterY = stripeBaseTop + stripeCurrentY + stripeHeight / 2;
  const stripeVelocityY = stripeCenterY - stripePrevY;

  stripePrevY = stripeCenterY;

  const descentBelowRest = Math.max(0, stripeCenterY - stripeRestCenterY);

  const maxRise = Math.max(0, contentTopAtRest, -config.riseTopGap);
  const contentRise = -Math.min(
    descentBelowRest * config.contentRiskRate,
    maxRise,
  );

  textLines.forEach((line) => {
    const gsapToStrip = line.restCenterY - stripeCenterY;

    const reachedLine =
      stripeCenterY + config.liftHeadStart >= line.restCenterY;

    const wakeInfluence = Math.exp(
      -(gsapToStrip * gsapToStrip) / (2 * config.wakeReach * config.wakeReach),
    );

    const wakeoffset = stripeVelocityY * wakeInfluence * config.wakeStrength;

    const lineTarget = (reachedLine ? contentRise : 0) + wakeoffset;

    line.currentY += (lineTarget - line.currentY) * config.lineSettleEase;

    gsap.set(line.el, { y: line.currentY });
  });
});

"use client";

import { useEffect, useRef } from "react";

type Point = { x: number; y: number };

function moveLeg(
  hip: Point,
  foot: Point,
  bend: number,
  leg: SVGPathElement | null,
  knee: SVGCircleElement | null,
) {
  const upperLength = 48;
  const lowerLength = 48;
  const dx = foot.x - hip.x;
  const dy = foot.y - hip.y;
  const distance = Math.max(4, Math.min(Math.hypot(dx, dy), upperLength + lowerLength - 1));
  const direction = Math.atan2(dy, dx);
  const kneeAngle = Math.acos(
    Math.max(-1, Math.min(1, (upperLength ** 2 + distance ** 2 - lowerLength ** 2) / (2 * upperLength * distance))),
  );
  const kneePoint = {
    x: hip.x + Math.cos(direction + bend * kneeAngle) * upperLength,
    y: hip.y + Math.sin(direction + bend * kneeAngle) * upperLength,
  };

  leg?.setAttribute("d", `M ${hip.x} ${hip.y} L ${kneePoint.x} ${kneePoint.y} L ${foot.x} ${foot.y}`);
  knee?.setAttribute("cx", `${kneePoint.x}`);
  knee?.setAttribute("cy", `${kneePoint.y}`);
}

export function PelicanBike({ locale }: { locale: "en" | "zh" }) {
  const nearLegRef = useRef<SVGPathElement>(null);
  const farLegRef = useRef<SVGPathElement>(null);
  const nearKneeRef = useRef<SVGCircleElement>(null);
  const farKneeRef = useRef<SVGCircleElement>(null);
  const nearFootRef = useRef<SVGPathElement>(null);
  const farFootRef = useRef<SVGPathElement>(null);
  const crankRef = useRef<SVGLineElement>(null);
  const leftPedalRef = useRef<SVGRectElement>(null);
  const rightPedalRef = useRef<SVGRectElement>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches) return;

    let frame = 0;
    let startTime = 0;
    const crankCenter = { x: 250, y: 219 };
    const radius = 17;

    const animate = (now: number) => {
      if (!startTime) startTime = now;
      const phase = ((now - startTime) / 1500) * Math.PI * 2;
      const leftFoot = {
        x: crankCenter.x + Math.cos(phase) * radius,
        y: crankCenter.y + Math.sin(phase) * radius,
      };
      const rightFoot = {
        x: crankCenter.x + Math.cos(phase + Math.PI) * radius,
        y: crankCenter.y + Math.sin(phase + Math.PI) * radius,
      };

      crankRef.current?.setAttribute("x1", `${leftFoot.x}`);
      crankRef.current?.setAttribute("y1", `${leftFoot.y}`);
      crankRef.current?.setAttribute("x2", `${rightFoot.x}`);
      crankRef.current?.setAttribute("y2", `${rightFoot.y}`);
      leftPedalRef.current?.setAttribute("x", `${leftFoot.x - 10}`);
      leftPedalRef.current?.setAttribute("y", `${leftFoot.y - 2}`);
      rightPedalRef.current?.setAttribute("x", `${rightFoot.x - 10}`);
      rightPedalRef.current?.setAttribute("y", `${rightFoot.y - 2}`);

      moveLeg({ x: 231, y: 144 }, leftFoot, 1, nearLegRef.current, nearKneeRef.current);
      moveLeg({ x: 229, y: 141 }, rightFoot, -1, farLegRef.current, farKneeRef.current);
      nearFootRef.current?.setAttribute("d", `M ${leftFoot.x - 10} ${leftFoot.y - 4} Q ${leftFoot.x} ${leftFoot.y - 8} ${leftFoot.x + 10} ${leftFoot.y - 4} l -2 5 h -19z`);
      farFootRef.current?.setAttribute("d", `M ${rightFoot.x - 10} ${rightFoot.y - 4} Q ${rightFoot.x} ${rightFoot.y - 8} ${rightFoot.x + 10} ${rightFoot.y - 4} l -2 5 h -19z`);
      frame = window.requestAnimationFrame(animate);
    };

    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <svg aria-label={locale === "zh" ? "一只骑自行车的鹈鹕" : "A pelican pedaling a bicycle"} className="pelican-art" role="img" viewBox="0 0 500 300">
      <defs>
        <linearGradient id="pelican-feathers" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#fffefa" />
          <stop offset="1" stopColor="#dceaf0" />
        </linearGradient>
        <linearGradient id="pelican-beak" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#f4bd58" />
          <stop offset="1" stopColor="#e69335" />
        </linearGradient>
        <linearGradient id="pelican-frame" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#a8d3d8" />
          <stop offset="1" stopColor="#5f9eaa" />
        </linearGradient>
      </defs>

      <g className="pelican-scenery" aria-hidden="true">
        <circle cx="84" cy="76" r="2" />
        <circle cx="415" cy="83" r="2.5" />
        <circle cx="391" cy="119" r="1.8" />
        <path d="M60 262h380" />
      </g>

      <g className="pelican-bicycle" fill="none" stroke="url(#pelican-frame)" strokeLinecap="round" strokeLinejoin="round">
        <g className="pelican-wheel" stroke="#9bc7cf" strokeWidth="3">
          <circle cx="145" cy="219" r="45" />
          <g className="pelican-wheel__spokes">
            <path d="M100 219h90M145 174v90M113 187l64 64M177 187l-64 64" />
          </g>
        </g>
        <g className="pelican-wheel" stroke="#9bc7cf" strokeWidth="3">
          <circle cx="360" cy="219" r="45" />
          <g className="pelican-wheel__spokes">
            <path d="M315 219h90M360 174v90M328 187l64 64M392 187l-64 64" />
          </g>
        </g>
        <g strokeWidth="6">
          <path d="M145 219l60-75 45 75-105 0 60-75h118l37 75-110 0" />
          <path d="M205 144l-12-13m-12 0h29M323 144l8-31m-13 0h24" />
          <path d="M190 131l12 0" stroke="#e8a447" strokeWidth="4" />
        </g>
        <line ref={crankRef} stroke="#e8a447" strokeWidth="4" x1="267" x2="233" y1="219" y2="219" />
        <circle cx="250" cy="219" r="7" fill="#e8a447" stroke="none" />
        <rect ref={leftPedalRef} fill="#e8a447" height="4" rx="2" stroke="none" width="20" x="257" y="217" />
        <rect ref={rightPedalRef} fill="#e8a447" height="4" rx="2" stroke="none" width="20" x="223" y="217" />
      </g>

      <g className="pelican-rider">
        <path className="pelican-leg pelican-leg--far" ref={farLegRef} d="M229 141l10 42 15 36" />
        <circle className="pelican-knee pelican-knee--far" ref={farKneeRef} cx="239" cy="183" r="4" />
        <path className="pelican-leg pelican-leg--near" ref={nearLegRef} d="M231 144l-10 39 29 36" />
        <circle className="pelican-knee" ref={nearKneeRef} cx="221" cy="183" r="4.5" />
        <path className="pelican-foot pelican-foot--far" d="M223 215q10-7 20 0l-2 5h-19z" ref={farFootRef} />
        <path className="pelican-foot" d="M257 215q10-7 20 0l-2 5h-19z" ref={nearFootRef} />

        <g className="pelican-body">
          <path className="pelican-tail" d="M174 112l-31-11q7 23 29 33l12-8z" />
          <ellipse className="pelican-torso" cx="218" cy="118" rx="59" ry="32" />
          <path className="pelican-neck" d="M255 113c-15-13-24-24-23-39 1-12 6-17 13-18 7 0 11 7 7 15-6 11 0 21 17 31l13 14z" />
          <path className="pelican-wing" d="M246 105c-17-8-38-5-55 11 9 14 29 22 48 15 9-9 12-18 7-26z" />
          <circle className="pelican-head" cx="247" cy="45" r="22" />
          <path className="pelican-beak" d="M265 42c29-8 73-6 112 4-32 12-77 17-111 8z" />
          <path className="pelican-beak-line" d="M268 50c36 3 72 0 102-5" />
          <path className="pelican-pouch" d="M268 50c12 10 25 17 39 22 18-4 35-12 51-24-7 31-25 50-47 46-21-4-35-20-43-44z" />
          <circle className="pelican-eye" cx="253" cy="40" r="2.7" />
          <path className="pelican-cheek" d="M230 53q9 5 17 1" />
        </g>
      </g>
    </svg>
  );
}

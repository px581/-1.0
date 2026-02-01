
import React, { useEffect, useRef } from 'react';
import { MoodBubble } from '../types';

interface PhysicsWorldProps {
  bubbles: MoodBubble[];
  isVenting: boolean;
}

// Matter is globally available from CDN
declare const Matter: any;

const PhysicsWorld: React.FC<PhysicsWorldProps> = ({ bubbles, isVenting }) => {
  const sceneRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<any>(null);
  const renderRef = useRef<any>(null);
  const runnerRef = useRef<any>(null);
  const bodiesMap = useRef<Map<string, any>>(new Map());

  useEffect(() => {
    if (!sceneRef.current) return;

    const { Engine, Render, Runner, Bodies, Composite, Events, Common } = Matter;

    const engine = Engine.create({
      gravity: { x: 0, y: -0.05 } // Very gentle upward float
    });
    engineRef.current = engine;

    const render = Render.create({
      element: sceneRef.current,
      engine: engine,
      options: {
        width: window.innerWidth,
        height: window.innerHeight,
        wireframes: false,
        background: 'transparent',
        pixelRatio: window.devicePixelRatio,
      }
    });
    renderRef.current = render;

    // Custom rendering for text and bubble aesthetics
    Events.on(render, 'afterRender', () => {
      const context = render.context;
      const bodies = Composite.allBodies(engine.world);

      context.save();
      context.font = '14px -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';

      bodies.forEach((body: any) => {
        if (body.label && body.isBubble) {
          const { x, y } = body.position;
          const radius = body.circleRadius;
          
          // 1. Draw Bubble Enhancement (Glossy effect)
          const gradient = context.createRadialGradient(
            x - radius * 0.3, y - radius * 0.3, radius * 0.1,
            x, y, radius
          );
          gradient.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
          gradient.addColorStop(0.4, 'rgba(186, 230, 253, 0.2)');
          gradient.addColorStop(1, 'rgba(125, 211, 252, 0.3)');
          
          context.beginPath();
          context.arc(x, y, radius, 0, Math.PI * 2);
          context.fillStyle = gradient;
          context.fill();
          
          // 2. Draw Text (with wrapping)
          context.fillStyle = 'rgba(15, 23, 42, 0.8)'; // slate-900 with opacity
          const maxWidth = radius * 1.5;
          const words = body.label.split('');
          let line = '';
          const lines = [];
          
          for (let n = 0; n < words.length; n++) {
            const testLine = line + words[n];
            const metrics = context.measureText(testLine);
            if (metrics.width > maxWidth && n > 0) {
              lines.push(line);
              line = words[n];
            } else {
              line = testLine;
            }
          }
          lines.push(line);

          const lineHeight = 18;
          const totalHeight = lines.length * lineHeight;
          lines.forEach((lineStr, i) => {
            context.fillText(
              lineStr, 
              x, 
              y - (totalHeight / 2) + (i * lineHeight) + (lineHeight / 2)
            );
          });
        }
      });
      context.restore();
    });

    // Walls
    const wallOptions = { isStatic: true, render: { visible: false } };
    const ground = Bodies.rectangle(window.innerWidth / 2, window.innerHeight + 50, window.innerWidth, 100, wallOptions);
    const roof = Bodies.rectangle(window.innerWidth / 2, -50, window.innerWidth, 100, wallOptions);
    const leftWall = Bodies.rectangle(-50, window.innerHeight / 2, 100, window.innerHeight, wallOptions);
    const rightWall = Bodies.rectangle(window.innerWidth + 50, window.innerHeight / 2, 100, window.innerHeight, wallOptions);
    
    Composite.add(engine.world, [ground, roof, leftWall, rightWall]);

    // Enhanced Flow Logic
    Events.on(engine, 'beforeUpdate', (event: any) => {
      const time = event.source.timing.timestamp * 0.001;
      bodiesMap.current.forEach((body) => {
        // Create a more organic "swimming" flow using sine waves
        const forceMagnitude = 0.0008 * body.mass;
        Matter.Body.applyForce(body, body.position, {
          x: Math.sin(time + body.id) * forceMagnitude,
          y: Math.cos(time * 0.7 + body.id) * forceMagnitude
        });
        
        // Limit max velocity to keep movement smooth
        const speed = Matter.Vector.magnitude(body.velocity);
        if (speed > 2) {
          Matter.Body.setVelocity(body, Matter.Vector.mult(Matter.Vector.normalise(body.velocity), 2));
        }
      });
    });

    Render.run(render);
    const runner = Runner.create();
    Runner.run(runner, engine);
    runnerRef.current = runner;

    const handleResize = () => {
      render.canvas.width = window.innerWidth;
      render.canvas.height = window.innerHeight;
      Matter.Body.setPosition(ground, { x: window.innerWidth / 2, y: window.innerHeight + 50 });
      Matter.Body.setPosition(rightWall, { x: window.innerWidth + 50, y: window.innerHeight / 2 });
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      Render.stop(render);
      Runner.stop(runner);
      Engine.clear(engine);
      render.canvas.remove();
      render.textures = {};
    };
  }, []);

  // Sync Matter.js bodies with React bubbles state
  useEffect(() => {
    if (!engineRef.current) return;
    const { Bodies, Composite } = Matter;

    const currentIds = new Set(bubbles.map(b => b.id));

    // Remove old bodies
    bodiesMap.current.forEach((body, id) => {
      if (!currentIds.has(id)) {
        Composite.remove(engineRef.current.world, body);
        bodiesMap.current.delete(id);
      }
    });

    // Add new bodies
    bubbles.forEach(bubble => {
      if (!bodiesMap.current.has(bubble.id)) {
        const radius = bubble.size / 2;
        // Spawn from the bottom input area
        const x = window.innerWidth / 2 + (Math.random() - 0.5) * 100;
        const y = window.innerHeight - 150;
        
        const body = Bodies.circle(x, y, radius, {
          restitution: 0.9,
          friction: 0.01,
          frictionAir: 0.01,
          label: bubble.text,
          render: {
            fillStyle: 'transparent', // Custom rendered in afterRender
            strokeStyle: 'rgba(255, 255, 255, 0.6)',
            lineWidth: 2
          }
        });
        
        body.isBubble = true;
        bodiesMap.current.set(bubble.id, body);
        Composite.add(engineRef.current.world, body);
        
        // Initial gentle push
        Matter.Body.setVelocity(body, { 
          x: (Math.random() - 0.5) * 5, 
          y: -3 - Math.random() * 2 
        });
      }
    });
  }, [bubbles]);

  // Handle stage visibility
  useEffect(() => {
    if (renderRef.current) {
        renderRef.current.canvas.style.opacity = isVenting ? '1' : '0';
        renderRef.current.canvas.style.transition = 'opacity 0.8s cubic-bezier(0.4, 0, 0.2, 1)';
        renderRef.current.canvas.style.pointerEvents = isVenting ? 'auto' : 'none';
    }
  }, [isVenting]);

  return <div ref={sceneRef} className="absolute inset-0 z-0" />;
};

export default PhysicsWorld;

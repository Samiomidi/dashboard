import { useEffect, useRef } from "react";
import Chart from "chart.js/auto";

export function BaseChart({ config, className = "h-56" }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const chart = new Chart(canvasRef.current, config);
    return () => chart.destroy();
  }, [config]);

  return (
    <div className={className}>
      <canvas ref={canvasRef} />
    </div>
  );
}

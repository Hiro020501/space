import type React from "react";
import { cn } from "@/utils";

interface ProgressRingArcProps {
  recognition?: number;
  speaking?: number;
  listening?: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

const clamp = (value: number) => Math.max(0, Math.min(1, value));

const ProgressRingArc: React.FC<ProgressRingArcProps> = ({
  recognition = 0,
  speaking = 0,
  listening = 0,
  size = 98,
  strokeWidth = 8,
  className,
}) => {
  const radius = 50 - strokeWidth / 2;
  const circumference = 2 * Math.PI * radius;

  // Each skill gets 1/3 of the circle
  const segmentAngle = 120;
  const gapAngle = 8;
  const arcAngle = segmentAngle - gapAngle;

  const arcLength = (circumference * arcAngle) / 360;
  const segmentLength = circumference / 3;

  const skills = [
    {
      name: "Recognition",
      progress: clamp(recognition),
      color: "#3B82F6",
    },
    {
      name: "Speaking",
      progress: clamp(speaking),
      color: "#10B981",
    },
    {
      name: "Listening",
      progress: clamp(listening),
      color: "#F59E0B",
    },
  ];

  const overall = skills.reduce((sum, skill) => sum + skill.progress, 0) / skills.length;

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={`Lesson progress ${Math.round(overall * 100)}%`}
      className={cn("progress-ring", className)}
    >
      {skills.map((skill, index) => {
        const rotation = -90 + index * segmentAngle;
        const filledLength = arcLength * skill.progress;

        return (
          <g key={skill.name} transform={`rotate(${rotation} 50 50)`}>
            {/* Background segment */}
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              strokeDasharray={`${arcLength} ${circumference - arcLength}`}
              className="text-gray-200 dark:text-gray-700"
            />

            {/* Filled progress */}
            {skill.progress > 0 && (
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke={skill.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${filledLength} ${circumference - filledLength}`}
                className="transition-all duration-500"
              />
            )}
          </g>
        );
      })}

      {/* Overall progress */}
      <text x="50" y="54" textAnchor="middle" fill="currentColor" fontSize="16" fontWeight="600">
        {Math.round(overall * 100)}%
      </text>
    </svg>
  );
};

export default ProgressRingArc;

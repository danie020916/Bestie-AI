import React from 'react';

interface BrandMarkProps {
  className?: string;
}

/** Minimalist geometric monogram for Bestie AI */
export function BrandMark({ className = 'h-8 w-8' }: BrandMarkProps) {
  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-[56%] w-[56%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M5 17V7C5 5.89543 5.89543 5 7 5H12.5C14.9853 5 17 7.01472 17 9.5C17 11.1046 16.1618 12.5135 14.899 13.3106"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M9 12H14C16.7614 12 19 14.2386 19 17C19 18.1046 18.1046 19 17 19H7C5.89543 19 5 18.1046 5 17"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

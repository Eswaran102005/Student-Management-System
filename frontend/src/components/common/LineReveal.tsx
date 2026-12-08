import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { lineContainerVariants, lineItemVariants } from '../../design-system/animations';

export interface LineRevealProps {
  children?: React.ReactNode;
  text?: string;
  lines?: string[];
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'span' | 'div';
  className?: string;
  lineClassName?: string;
  stagger?: number;
  delay?: number;
}

export const LineReveal: React.FC<LineRevealProps> = ({
  children,
  text,
  lines,
  as: Component = 'div',
  className = '',
  lineClassName = '',
  stagger = 0.08,
  delay = 0.05,
}) => {
  const shouldReduceMotion = useReducedMotion();

  // If text or lines are provided, split into sequential line elements
  const computedLines = React.useMemo(() => {
    if (lines && lines.length > 0) return lines;
    if (text) {
      if (text.includes('\n')) return text.split('\n').filter(Boolean);
      return [text];
    }
    return null;
  }, [text, lines]);

  // When reduced motion is preferred, render without transform animations
  if (shouldReduceMotion) {
    return (
      <Component className={className}>
        {computedLines ? (
          computedLines.map((line, idx) => (
            <span key={idx} className={`block ${lineClassName}`}>
              {line}
            </span>
          ))
        ) : (
          children
        )}
      </Component>
    );
  }

  if (computedLines) {
    return (
      <motion.div
        variants={lineContainerVariants}
        initial="hidden"
        animate="visible"
        custom={{ stagger, delay }}
        className={`overflow-hidden ${className}`}
      >
        {computedLines.map((line, idx) => (
          <div key={idx} className="overflow-hidden">
            <motion.div variants={lineItemVariants} className={lineClassName}>
              {line}
            </motion.div>
          </div>
        ))}
      </motion.div>
    );
  }

  // Children mode
  return (
    <motion.div
      variants={lineContainerVariants}
      initial="hidden"
      animate="visible"
      custom={{ stagger, delay }}
      className={`overflow-hidden ${className}`}
    >
      <div className="overflow-hidden">
        <motion.div variants={lineItemVariants} className={lineClassName}>
          {children}
        </motion.div>
      </div>
    </motion.div>
  );
};

export default LineReveal;


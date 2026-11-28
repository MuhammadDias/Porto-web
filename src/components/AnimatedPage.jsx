import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const pageVariants = {
  initial: { opacity: 0, y: 14 },
  in: { opacity: 1, y: 0 },
  out: { opacity: 0, y: -8 },
};

// Short and decelerating so navigation feels instant but still smooth.
const pageTransition = { type: 'tween', ease: [0.22, 1, 0.36, 1], duration: 0.32 };

export const AnimatedPage = ({ children }) => {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      initial="initial"
      animate="in"
      exit="out"
      variants={reduceMotion ? { initial: { opacity: 0 }, in: { opacity: 1 }, out: { opacity: 0 } } : pageVariants}
      transition={reduceMotion ? { duration: 0.15 } : pageTransition}
    >
      {children}
    </motion.div>
  );
};

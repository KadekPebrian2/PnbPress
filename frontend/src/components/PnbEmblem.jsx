import React from 'react';

export default function PnbEmblem({ height = 40, style = {}, alt = 'PNB Press - Politeknik Negeri Bali' }) {
  return (
    <img
      src="/pnb-press-logo.jpg"
      alt={alt}
      style={{
        height,
        width: 'auto',
        maxWidth: '100%',
        objectFit: 'contain',
        display: 'block',
        borderRadius: '6px',
        ...style
      }}
    />
  );
}

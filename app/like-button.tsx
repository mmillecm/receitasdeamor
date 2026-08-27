"use client";

import { useState } from "react";

export default function LikeButton() {
  const [curtidas, setCurtidas] = useState(0);

  return (
    <button
      type="button"
      className="btn btn-danger btn-lg"
      onClick={() => setCurtidas(curtidas + 1)}
    >
      ❤️ Curtidas: {curtidas}
    </button>
  );
}

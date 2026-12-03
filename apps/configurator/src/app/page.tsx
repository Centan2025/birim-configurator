"use client";

import dynamic from "next/dynamic";
import React from "react";
import { BirimCubeLoader } from "../components/ui/BirimCubeLoader";

const BirimStudioWorkspace = dynamic(
  () => import("../v11/BirimStudioWorkspace").then((m) => m.BirimStudioWorkspace),
  {
    ssr: false,
    loading: () => <BirimCubeLoader fullscreen />,
  }
);

export default function ConfiguratorRootPage() {
  return <BirimStudioWorkspace initialMode="studio" />;
}

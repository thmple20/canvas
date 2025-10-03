"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import io from "socket.io-client";
import InitialData from "./initialData";
import "@excalidraw/excalidraw/index.css";

const Excalidraw = dynamic(
  () => import("@excalidraw/excalidraw").then((mod) => mod.Excalidraw),
  { ssr: false }
);

let socket;

export default function App() {
  const excalidrawRef = useRef<any>(null);
  const excalidrawWrapperRef = useRef<HTMLDivElement>(null);

  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [viewModeEnabled, setViewModeEnabled] = useState(false);
  const [zenModeEnabled, setZenModeEnabled] = useState(false);
  const [gridModeEnabled, setGridModeEnabled] = useState(false);

  useEffect(() => {
    const updateDimensions = () => {
      setDimensions({
        width: excalidrawWrapperRef.current?.clientWidth || 0,
        height: excalidrawWrapperRef.current?.clientHeight || 0,
      });
    };

    updateDimensions();
    window.addEventListener("resize", updateDimensions);

    return () => window.removeEventListener("resize", updateDimensions);
  }, []);

  // Emit changes to server
  const handleChange = (elements: any, state: any) => {
    console.log("Elements:", elements);
    console.log("State:", state);
    if (socket && elements.length > 0) {
      // socket.emit("drawing", { elements, appState: state });
    }
  };

  const updateScene = () => {
    const sceneData = {
      elements: [
        {
          type: "rectangle",
          version: 141,
          versionNonce: 361174001,
          isDeleted: false,
          id: "oDVXy8D6rom3H1-LLH2-f",
          fillStyle: "hachure",
          strokeWidth: 1,
          strokeStyle: "solid",
          roughness: 1,
          opacity: 100,
          angle: 0,
          x: 100.5,
          y: 93.6,
          strokeColor: "#c92a2a",
          backgroundColor: "transparent",
          width: 186.47,
          height: 141.97,
          seed: 1968410350,
          groupIds: [],
        },
      ],
      appState: {
        viewBackgroundColor: "#edf2ff",
      },
    };
    excalidrawRef.current?.updateScene(sceneData);
  };

  return (
    <div className="App">
      <div
        className="excalidraw-wrapper"
        ref={excalidrawWrapperRef}
        style={{ height: "80vh" }}
      >
        <Excalidraw
          ref={excalidrawRef}
          width={dimensions.width}
          height={dimensions.height}
          initialData={InitialData}
          viewModeEnabled={viewModeEnabled}
          zenModeEnabled={zenModeEnabled}
          gridModeEnabled={gridModeEnabled}
          onChange={handleChange}
        />
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useSearchParams } from "next/navigation";
import { Excalidraw } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";

// Initialize Socket.IO client
const socket: Socket = io("https://canvas-bn.onrender.com", {
  autoConnect: false,
});
// const socket: Socket = io("http://localhost:4004", {
//   autoConnect: false,
// });
export default function Page() {
  const excalidrawAPI = useRef<any>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const searchParams = useSearchParams();
  const roomId = searchParams.get("room") || "default-room";

  const pendingDrawings = useRef<any[]>([]);
  const lastEmit = useRef(0);
  const isUpdatingFromSocket = useRef(false);
  const lastElementsHash = useRef("");
  const filesCache = useRef<any>({});

  // Resize handler
  useEffect(() => {
    const updateDimensions = () => {
      setDimensions({
        width: wrapperRef.current?.clientWidth || 0,
        height: wrapperRef.current?.clientHeight || 0,
      });
    };
    updateDimensions();
    window.addEventListener("resize", updateDimensions);
    return () => window.removeEventListener("resize", updateDimensions);
  }, []);

  // Socket connection
  useEffect(() => {
    socket.connect();

    socket.on("connect", () => {
      console.log("✅ Connected:", socket.id);
      socket.emit("joinRoom", roomId);
    });

    // Receive drawings from other clients
    socket.on("received-drawing", (data) => {
      if (!data?.elements) {
        console.warn("⚠️ Received drawing with no elements");
        return;
      }

      console.log(
        "🔴 Received drawing - Elements:",
        data.elements.length,
        "Files:",
        data.files ? Object.keys(data.files).length : 0
      );

      // If Excalidraw API isn't available yet, queue the drawing
      if (!excalidrawAPI.current) {
        console.log(
          "⏳ API not ready, queuing drawing. Total queued:",
          pendingDrawings.current.length + 1
        );
        pendingDrawings.current.push(data);
        return;
      }

      // Apply the drawing immediately
      console.log("📥 Applying drawing immediately");
      isUpdatingFromSocket.current = true;

      try {
        // Merge files into cache
        if (data.files) {
          filesCache.current = { ...filesCache.current, ...data.files };
        }

        excalidrawAPI.current.updateScene({
          elements: data.elements,
          appState: {
            viewBackgroundColor: data.appState?.viewBackgroundColor || "#fff",
          },
        });

        // Add files to Excalidraw
        if (data.files && Object.keys(data.files).length > 0) {
          excalidrawAPI.current.addFiles(Object.values(data.files));
        }

        lastElementsHash.current = JSON.stringify(data.elements);
        console.log("✅ Drawing applied successfully");
      } catch (error) {
        console.error("❌ Error updating scene:", error);
      }

      setTimeout(() => {
        isUpdatingFromSocket.current = false;
      }, 100);
    });

    socket.on("disconnect", () => console.log("❌ Disconnected"));

    return () => {
      socket.off("received-drawing");
      socket.off("connect");
      socket.off("disconnect");
      socket.disconnect();
    };
  }, [roomId]);

  // Emit drawing changes (throttled and only when not receiving)
  const handleChange = (elements: any[], state: any, files: any) => {
    // Don't emit if we're currently updating from socket
    if (isUpdatingFromSocket.current) {
      return;
    }

    if (!elements || elements.length === 0) return;

    // Update files cache
    if (files) {
      filesCache.current = { ...filesCache.current, ...files };
    }

    // Check if elements actually changed
    const currentHash = JSON.stringify(elements);
    if (currentHash === lastElementsHash.current) {
      return;
    }

    const now = Date.now();
    if (now - lastEmit.current > 50) {
      lastEmit.current = now;
      lastElementsHash.current = currentHash;

      console.log(
        "📤 Emitting drawing:",
        elements.length,
        "elements,",
        Object.keys(filesCache.current).length,
        "files to room:",
        roomId
      );
      socket.emit("drawing", {
        roomId,
        elements,
        files: filesCache.current,
        appState: { viewBackgroundColor: state?.viewBackgroundColor || "#fff" },
      });
    }
  };

  // Handle Excalidraw initialization
  const handleExcalidrawAPI = (api: any) => {
    console.log("🎨 Excalidraw API received");
    excalidrawAPI.current = api;

    // Apply any pending drawings
    if (pendingDrawings.current.length > 0) {
      console.log(
        "📦 Applying",
        pendingDrawings.current.length,
        "pending drawings"
      );

      // Get the most recent drawing
      const latestDrawing =
        pendingDrawings.current[pendingDrawings.current.length - 1];

      isUpdatingFromSocket.current = true;

      setTimeout(() => {
        try {
          // Merge files into cache
          if (latestDrawing.files) {
            filesCache.current = {
              ...filesCache.current,
              ...latestDrawing.files,
            };
          }

          api.updateScene({
            elements: latestDrawing.elements,
            appState: {
              viewBackgroundColor:
                latestDrawing.appState?.viewBackgroundColor || "#fff",
            },
          });

          // Add files to Excalidraw
          if (
            latestDrawing.files &&
            Object.keys(latestDrawing.files).length > 0
          ) {
            api.addFiles(Object.values(latestDrawing.files));
          }

          lastElementsHash.current = JSON.stringify(latestDrawing.elements);
          pendingDrawings.current = [];

          console.log("✅ Pending drawings applied");
        } catch (error) {
          console.error("❌ Error applying pending drawings:", error);
        }

        setTimeout(() => {
          isUpdatingFromSocket.current = false;
        }, 100);
      }, 500); // Give Excalidraw time to fully initialize
    }
  };

  return (
    <div ref={wrapperRef} style={{ width: "100%", height: "100vh" }}>
      <h1 style={{ textAlign: "center", margin: "10px 0" }}>
        Collaborative Whiteboard (Room: {roomId})
      </h1>
      <Excalidraw
        excalidrawAPI={handleExcalidrawAPI}
        initialData={{
          elements: [],
          appState: { viewBackgroundColor: "#fff" },
        }}
        onChange={handleChange}
      />
    </div>
  );
}

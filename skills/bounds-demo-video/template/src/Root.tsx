import React from "react";
import { Composition } from "remotion";
import { Chassis, CHASSIS_SECONDS } from "./Chassis";
import { FPS, HEIGHT, sec, WIDTH } from "./theme";
import { Tour, TOUR_SECONDS } from "./Tour";

export function Root() {
  return (
    <>
      <Composition id="Tour" component={Tour} durationInFrames={sec(TOUR_SECONDS)} fps={FPS} width={WIDTH} height={HEIGHT} />
      <Composition id="Chassis" component={Chassis} durationInFrames={sec(CHASSIS_SECONDS)} fps={FPS} width={WIDTH} height={HEIGHT} />
    </>
  );
}

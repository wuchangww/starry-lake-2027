// Centre of the painted spiral, in the sky texture's UV coordinates.
export const eyeU=813/1774,eyeV=1-321/887
export const skySpan=aspect=>Math.max(1.64,2*Math.atan(.63*aspect)*1.16)
export const eyeYaw=aspect=>(.5-eyeU)*skySpan(aspect)
export const eyeAltitude=(eyeV-.095)/1.19
export function eyePosition(camera,z){
  const yaw=eyeYaw(camera.aspect),d=camera.position.z-z
  return {x:camera.position.x-d*Math.tan(yaw),
    y:camera.position.y+d*Math.tan(eyeAltitude)/Math.cos(yaw)}
}

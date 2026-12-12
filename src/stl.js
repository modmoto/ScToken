import * as THREE from "three";
import { STLExporter } from "three/addons/exporters/STLExporter.js";

export function toStl({ positions, indices }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  const data = new STLExporter().parse(new THREE.Mesh(geometry), {
    binary: true,
  });
  geometry.dispose();
  return new Uint8Array(data.buffer);
}

export function fileName({ faction, lines }, extension) {
  const slug = lines
    .join(" ")
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/[^a-z0-9äöüß]+/g, "-")
    .replace(/^-|-$/g, "");
  return `sc-token-${faction}-${slug || "custom"}.${extension}`;
}

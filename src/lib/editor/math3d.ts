/** Small, dependency-free 3D math helpers used by the 3D layer renderer. */

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];
/** Column-major 4×4 matrix. */
export type Mat4 = number[];

export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

export function isFiniteNumber(value: unknown): value is number {
	return typeof value === "number" && Number.isFinite(value);
}

export function clampNumber(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

export function vec3(value: unknown, fallback: Vec3 = [0, 0, 0]): Vec3 {
	if (Array.isArray(value) && value.length >= 3) {
		const x = Number(value[0]);
		const y = Number(value[1]);
		const z = Number(value[2]);
		if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
			return [x, y, z];
		}
	}
	return [...fallback];
}

export function vec2(value: unknown, fallback: Vec2 = [0, 0]): Vec2 {
	if (Array.isArray(value) && value.length >= 2) {
		const x = Number(value[0]);
		const y = Number(value[1]);
		if (Number.isFinite(x) && Number.isFinite(y)) return [x, y];
	}
	return [...fallback];
}

export function v3Add(a: Vec3, b: Vec3): Vec3 {
	return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function v3Sub(a: Vec3, b: Vec3): Vec3 {
	return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function v3Scale(a: Vec3, s: number): Vec3 {
	return [a[0] * s, a[1] * s, a[2] * s];
}

export function v3Mul(a: Vec3, b: Vec3): Vec3 {
	return [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
}

export function v3Dot(a: Vec3, b: Vec3): number {
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function v3Cross(a: Vec3, b: Vec3): Vec3 {
	return [
		a[1] * b[2] - a[2] * b[1],
		a[2] * b[0] - a[0] * b[2],
		a[0] * b[1] - a[1] * b[0],
	];
}

export function v3Len(a: Vec3): number {
	return Math.hypot(a[0], a[1], a[2]);
}

export function v3Normalize(a: Vec3): Vec3 {
	const length = v3Len(a);
	if (length <= 1e-12) return [0, 0, 0];
	return [a[0] / length, a[1] / length, a[2] / length];
}

export function v3Lerp(a: Vec3, b: Vec3, t: number): Vec3 {
	return [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	];
}

export function v3Same(a: readonly number[], b: readonly number[]): boolean {
	if (a.length !== b.length) return false;
	for (let index = 0; index < a.length; index++) {
		if (Math.abs((a[index] ?? 0) - (b[index] ?? 0)) > 1e-9) return false;
	}
	return true;
}

export function mat4Identity(): Mat4 {
	return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

/** Column-major matrix multiply: `a * b`. */
export function mat4Multiply(a: Mat4, b: Mat4): Mat4 {
	const out = new Array<number>(16);
	for (let column = 0; column < 4; column++) {
		const b0 = b[column * 4]!;
		const b1 = b[column * 4 + 1]!;
		const b2 = b[column * 4 + 2]!;
		const b3 = b[column * 4 + 3]!;
		for (let row = 0; row < 4; row++) {
			out[column * 4 + row] =
				a[row]! * b0 +
				a[4 + row]! * b1 +
				a[8 + row]! * b2 +
				a[12 + row]! * b3;
		}
	}
	return out;
}

/** Rotation matrix (3×3, column-major 9 entries) using Godot's default YXZ order. */
export function rotationMatrixYxz(
	rotationDegrees: readonly number[],
): [number, number, number, number, number, number, number, number, number] {
	const x = (rotationDegrees[0] ?? 0) * DEG_TO_RAD;
	const y = (rotationDegrees[1] ?? 0) * DEG_TO_RAD;
	const z = (rotationDegrees[2] ?? 0) * DEG_TO_RAD;
	const cx = Math.cos(x);
	const sx = Math.sin(x);
	const cy = Math.cos(y);
	const sy = Math.sin(y);
	const cz = Math.cos(z);
	const sz = Math.sin(z);
	// Ry * Rx * Rz (Godot's default EULER_ORDER_YXZ).
	const r00 = cy * cz + sy * sx * sz;
	const r01 = -cy * sz + sy * sx * cz;
	const r02 = sy * cx;
	const r10 = cx * sz;
	const r11 = cx * cz;
	const r12 = -sx;
	const r20 = -sy * cz + cy * sx * sz;
	const r21 = sy * sz + cy * sx * cz;
	const r22 = cy * cx;

	return [r00, r10, r20, r01, r11, r21, r02, r12, r22];
}

/** Builds a transform matrix from position, Euler rotation (degrees), and scale. */
export function mat4Compose(
	position: readonly number[],
	rotationDegrees: readonly number[],
	scale: readonly number[],
): Mat4 {
	const r = rotationMatrixYxz(rotationDegrees);
	const sx = scale[0] ?? 1;
	const sy = scale[1] ?? 1;
	const sz = scale[2] ?? 1;
	return [
		r[0] * sx,
		r[1] * sx,
		r[2] * sx,
		0,
		r[3] * sy,
		r[4] * sy,
		r[5] * sy,
		0,
		r[6] * sz,
		r[7] * sz,
		r[8] * sz,
		0,
		position[0] ?? 0,
		position[1] ?? 0,
		position[2] ?? 0,
		1,
	];
}

export function mat4TransformPoint(m: Mat4, point: readonly number[]): Vec3 {
	const x = point[0] ?? 0;
	const y = point[1] ?? 0;
	const z = point[2] ?? 0;
	return [
		m[0]! * x + m[4]! * y + m[8]! * z + m[12]!,
		m[1]! * x + m[5]! * y + m[9]! * z + m[13]!,
		m[2]! * x + m[6]! * y + m[10]! * z + m[14]!,
	];
}

export function mat4TransformDir(m: Mat4, dir: readonly number[]): Vec3 {
	const x = dir[0] ?? 0;
	const y = dir[1] ?? 0;
	const z = dir[2] ?? 0;
	return [
		m[0]! * x + m[4]! * y + m[8]! * z,
		m[1]! * x + m[5]! * y + m[9]! * z,
		m[2]! * x + m[6]! * y + m[10]! * z,
	];
}

export function mat4Translation(x: number, y: number, z: number): Mat4 {
	return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
}

export function mat4Invert(m: Mat4): Mat4 {
	const a00 = m[0]!, a01 = m[1]!, a02 = m[2]!, a03 = m[3]!;
	const a10 = m[4]!, a11 = m[5]!, a12 = m[6]!, a13 = m[7]!;
	const a20 = m[8]!, a21 = m[9]!, a22 = m[10]!, a23 = m[11]!;
	const a30 = m[12]!, a31 = m[13]!, a32 = m[14]!, a33 = m[15]!;
	const b00 = a00 * a11 - a01 * a10;
	const b01 = a00 * a12 - a02 * a10;
	const b02 = a00 * a13 - a03 * a10;
	const b03 = a01 * a12 - a02 * a11;
	const b04 = a01 * a13 - a03 * a11;
	const b05 = a02 * a13 - a03 * a12;
	const b06 = a20 * a31 - a21 * a30;
	const b07 = a20 * a32 - a22 * a30;
	const b08 = a20 * a33 - a23 * a30;
	const b09 = a21 * a32 - a22 * a31;
	const b10 = a21 * a33 - a23 * a31;
	const b11 = a22 * a33 - a23 * a32;
	let det =
		b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
	if (Math.abs(det) < 1e-12) return mat4Identity();
	det = 1 / det;
	return [
		(a11 * b11 - a12 * b10 + a13 * b09) * det,
		(a02 * b10 - a01 * b11 - a03 * b09) * det,
		(a31 * b05 - a32 * b04 + a33 * b03) * det,
		(a22 * b04 - a21 * b05 - a23 * b03) * det,
		(a12 * b08 - a10 * b11 - a13 * b07) * det,
		(a00 * b11 - a02 * b08 + a03 * b07) * det,
		(a32 * b02 - a30 * b05 - a33 * b01) * det,
		(a20 * b05 - a22 * b02 + a23 * b01) * det,
		(a10 * b10 - a11 * b08 + a13 * b06) * det,
		(a01 * b08 - a00 * b10 - a03 * b06) * det,
		(a30 * b04 - a31 * b02 + a33 * b00) * det,
		(a21 * b02 - a20 * b04 - a23 * b00) * det,
		(a11 * b07 - a10 * b09 - a12 * b06) * det,
		(a00 * b09 - a01 * b07 + a02 * b06) * det,
		(a31 * b01 - a30 * b03 - a32 * b00) * det,
		(a20 * b03 - a21 * b01 + a22 * b00) * det,
	];
}

export function mat3Multiply(a: readonly number[], b: readonly number[]): number[] {
	const out = new Array<number>(9).fill(0);
	for (let col = 0; col < 3; col++) {
		for (let row = 0; row < 3; row++) {
			out[col * 3 + row] =
				(a[row] ?? 0) * (b[col * 3] ?? 0) +
				(a[3 + row] ?? 0) * (b[col * 3 + 1] ?? 0) +
				(a[6 + row] ?? 0) * (b[col * 3 + 2] ?? 0);
		}
	}
	return out;
}

/** Rotates Euler angles (degrees, YXZ) around one local axis by `angleRad`. */
export function rotateEulerLocalAxis(
	rotationDegrees: readonly number[],
	axisIndex: 0 | 1 | 2,
	angleRad: number,
): Vec3 {
	const current = rotationMatrixYxz(rotationDegrees);
	const c = Math.cos(angleRad);
	const s = Math.sin(angleRad);
	let axis: number[];
	if (axisIndex === 0) axis = [1, 0, 0, 0, c, s, 0, -s, c];
	else if (axisIndex === 1) axis = [c, 0, -s, 0, 1, 0, s, 0, c];
	else axis = [c, s, 0, -s, c, 0, 0, 0, 1];
	const next = mat3Multiply(current, axis);
	return rotationFromMat3(next);
}

/** Euler angles (degrees, YXZ order) from a pure rotation matrix. */
export function rotationFromMat3(m: readonly number[]): Vec3 {
	// m is column-major 3×3: entries [r00,r10,r20, r01,r11,r21, r02,r12,r22].
	const sinX = clampNumber(-(m[7] ?? 0), -1, 1);
	const x = Math.asin(sinX);
	let y: number;
	let z: number;
	if (Math.abs(Math.cos(x)) > 1e-6) {
		y = Math.atan2(m[6] ?? 0, m[8] ?? 0);
		z = Math.atan2(m[1] ?? 0, m[4] ?? 0);
	} else {
		y = Math.atan2(-(m[2] ?? 0), m[0] ?? 0);
		z = 0;
	}
	return [x * RAD_TO_DEG, y * RAD_TO_DEG, z * RAD_TO_DEG];
}

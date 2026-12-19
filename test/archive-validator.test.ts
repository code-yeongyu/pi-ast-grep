import { describe, it } from "vitest";

describe("archive validator", () => {
	// extractZipArchive currently delegates validation to extract-zip. No dedicated validator yet.
	it.todo("#given a dedicated archive validator #when extracting an archive #then reject zip slip entries");
});

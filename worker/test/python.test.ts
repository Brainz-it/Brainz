import { describe, expect, it } from "vitest";
import { bumpPyproject, bumpRequirements } from "../src/ecosystems/python.js";

describe("requirements.txt", () => {
  it("met à jour la bonne ligne en conservant extras, marqueurs et commentaires", () => {
    const input = [
      "Django==3.2.1  # web",
      "requests[security]>=2.19.0,<3 ; python_version >= '3.8'",
      "requests-oauthlib==1.3.0",
      "-r base.txt",
      "",
    ].join("\n");
    const a = bumpRequirements(input, "django", "3.2.25");
    expect(a.content.split("\n")[0]).toBe("Django==3.2.25  # web");
    const b = bumpRequirements(a.content, "requests", "2.32.0");
    expect(b.content.split("\n")[1]).toBe("requests[security]>=2.32.0 ; python_version >= '3.8'");
    expect(b.content.split("\n")[2]).toBe("requests-oauthlib==1.3.0");
    expect(b.content.split("\n")[3]).toBe("-r base.txt");
  });
  it("reconnaît les graphies équivalentes (PEP 503)", () => {
    expect(bumpRequirements("PyYAML==5.3\n", "pyyaml", "5.4").content).toBe("PyYAML==5.4\n");
    expect(bumpRequirements("zope.interface==5.0\n", "zope-interface", "5.5").content).toBe("zope.interface==5.5\n");
  });
});

describe("pyproject.toml", () => {
  it("PEP 621 : retire les bornes hautes mais garde le marqueur", () => {
    const toml = `[project]\ndependencies = [\n  "jinja2>=2.10,<3",\n  "jinja2-time",\n  "pillow==9.0.0; sys_platform != 'win32'",\n]\n`;
    let r = bumpPyproject(toml, "jinja2", "3.1.4", false);
    r = bumpPyproject(r.content, "pillow", "10.3.0", false);
    expect(r.content).toContain('"jinja2>=3.1.4"');
    expect(r.content).toContain('"jinja2-time"');
    expect(r.content).toContain(`"pillow==10.3.0; sys_platform != 'win32'"`);
  });
  it("Poetry : formes courte et table", () => {
    const toml = `[tool.poetry.dependencies]\npython = "^3.11"\nurllib3 = "^1.26.4"\nfastapi = { version = "0.65.1", extras = ["all"] }\n`;
    let r = bumpPyproject(toml, "urllib3", "1.26.19", true);
    r = bumpPyproject(r.content, "fastapi", "0.109.1", true);
    expect(r.content).toContain('urllib3 = "^1.26.19"');
    expect(r.content).toContain('fastapi = { version = "^0.109.1", extras = ["all"] }');
    expect(r.content).toContain('python = "^3.11"');
  });
});

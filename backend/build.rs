use std::{env, fs, path::PathBuf};

/// Finds the panel workspace root that this extension is staged into and sets
/// `panel_1_3_plus` when it is panel 1.3.0 or newer, so OAuth approval can use
/// the 1.3.0 reauthentication API while still compiling on 1.2.x.
fn main() {
    println!("cargo::rustc-check-cfg=cfg(panel_1_3_plus)");

    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap());

    let panel_root = manifest_dir
        .ancestors()
        .skip(1)
        .find_map(|dir| {
            let cargo = dir.join("Cargo.toml");
            let contents = fs::read_to_string(&cargo).ok()?;
            contents.contains("[workspace]").then(|| (dir.to_path_buf(), contents))
        });

    if let Some((root, contents)) = panel_root {
        println!("cargo:rerun-if-changed={}", root.join("Cargo.toml").display());

        if let Some(version) = workspace_version(&contents)
            && is_1_3_plus(&version)
        {
            println!("cargo:rustc-cfg=panel_1_3_plus");
        }
    }
}

fn workspace_version(contents: &str) -> Option<String> {
    contents.lines().find_map(|line| {
        let rest = line.trim().strip_prefix("package.version")?;
        let value = rest.trim_start().strip_prefix('=')?.trim();
        Some(value.trim_matches('"').to_string())
    })
}

fn is_1_3_plus(version: &str) -> bool {
    let mut parts = version.split('.');
    let major = parts.next().and_then(|part| part.parse::<u64>().ok());
    let minor = parts.next().and_then(|part| part.parse::<u64>().ok());

    match (major, minor) {
        (Some(major), Some(minor)) => (major, minor) >= (1, 3),
        _ => false,
    }
}

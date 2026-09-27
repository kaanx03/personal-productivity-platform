fn main() {
    // `tauri_build::build()` emits its own `rerun-if-changed` list, which replaces cargo's
    // default "any file in the package" watch — so a redrawn icon never reaches the binary
    // and the window keeps the Tauri logo until something unrelated forces a rebuild.
    println!("cargo:rerun-if-changed=icons");
    tauri_build::build()
}

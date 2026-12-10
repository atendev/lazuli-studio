fn main() {
    // `generate_context!` needs the front end folder to exist, even when only Rust is checked.
    std::fs::create_dir_all("../dist").expect("create the front end dist folder");
    tauri_build::build()
}

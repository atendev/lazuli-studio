//! Text input settings for the webview on Linux: inline IME composition and spellcheck.
//!
//! wry turns IME preedit off on every Linux webview, and WebKitGTK ships with spellcheck off. The
//! IME and spellcheck check (planning ticket 013) found both work once turned on: preedit, the candidate
//! popup and the commit all behave, and underlines show once a hunspell dictionary is installed.

/// The spellcheck languages for a locale, such as `de_DE` for `de_DE.UTF-8`. `en_US` when the locale is
/// unset or has no language (`C`, `POSIX`), because that is the dictionary the check ran with.
pub fn spellcheck_languages(locale: Option<&str>) -> Vec<String> {
    let language = locale
        .map(|l| l.split(['.', '@']).next().unwrap_or(""))
        .filter(|l| !l.is_empty() && *l != "C" && *l != "POSIX");
    vec![language.unwrap_or("en_US").to_string()]
}

/// The locale the process runs in, read the way libc does: `LC_ALL`, then `LC_MESSAGES`, then `LANG`.
pub fn locale_from_env() -> Option<String> {
    ["LC_ALL", "LC_MESSAGES", "LANG"]
        .iter()
        .filter_map(|name| std::env::var(name).ok())
        .find(|value| !value.is_empty())
}

/// Turns on inline IME composition and spellcheck for `window`'s webview.
#[cfg(target_os = "linux")]
pub fn apply(window: &tauri::WebviewWindow) {
    let languages = spellcheck_languages(locale_from_env().as_deref());
    let result = window.with_webview(move |webview| {
        use webkit2gtk::{InputMethodContextExt, WebContextExt, WebViewExt};
        let view = webview.inner();
        if let Some(input) = view.input_method_context() {
            input.set_enable_preedit(true);
        }
        if let Some(context) = view.context() {
            let languages: Vec<&str> = languages.iter().map(String::as_str).collect();
            context.set_spell_checking_enabled(true);
            context.set_spell_checking_languages(&languages);
        }
    });
    if let Err(err) = result {
        eprintln!("could not set the webview's text input: {err}");
    }
}

#[cfg(not(target_os = "linux"))]
pub fn apply(_window: &tauri::WebviewWindow) {}

#[cfg(test)]
mod tests {
    use super::spellcheck_languages;

    #[test]
    fn a_locale_loses_its_encoding_and_modifier() {
        assert_eq!(spellcheck_languages(Some("de_DE.UTF-8")), ["de_DE"]);
        assert_eq!(spellcheck_languages(Some("sr_RS@latin")), ["sr_RS"]);
        assert_eq!(spellcheck_languages(Some("en_GB")), ["en_GB"]);
    }

    #[test]
    fn no_locale_falls_back_to_en_us() {
        assert_eq!(spellcheck_languages(None), ["en_US"]);
        assert_eq!(spellcheck_languages(Some("")), ["en_US"]);
    }

    #[test]
    fn the_c_locale_falls_back_to_en_us() {
        assert_eq!(spellcheck_languages(Some("C")), ["en_US"]);
        assert_eq!(spellcheck_languages(Some("C.UTF-8")), ["en_US"]);
        assert_eq!(spellcheck_languages(Some("POSIX")), ["en_US"]);
    }
}

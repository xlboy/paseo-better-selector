import { messages, resolveLocale } from "./i18n";
import { defineTranslations, useTranslation, useSettings } from "@getpaseo/plugin/client";
import {
  SettingsAction,
  SettingsCard,
  SettingsRow,
  SettingsSection,
  SettingsSwitch,
  SettingsSelect,
} from "@getpaseo/plugin/client/ui";
import { Platform } from "react-native";
import { defaults, selectorSettings, type Settings } from "../shared/settings";

const translations = defineTranslations({ resources: messages });
const actions = ["text", "markdown", "code", "quote", "screenshot"] as const;

export function settingsScreen(onSaved: (values: Settings) => void) {
  return function Preferences() {
    const state = useSettings(selectorSettings);
    const { locale } = useTranslation(translations);
    const values = state.status === "ready" ? state.values : defaults;
    const t = messages[resolveLocale(values.language, locale)];
    if (state.status === "invalid" || state.status === "error") {
      return (
        <SettingsCard>
          <SettingsAction
            label={t.readError}
            hint={state.error}
            actionLabel={state.status === "invalid" ? t.reset : t.retry}
            onPress={() =>
              void (state.status === "invalid"
                ? state.reset().then((ok) => {
                    if (ok) onSaved(defaults);
                  })
                : state.reload())
            }
          />
        </SettingsCard>
      );
    }
    const ready = state.status === "ready";
    const disabled = !ready || state.saving;
    const save = async (next: Settings) => {
      if (ready && (await state.save(next, state.revision))) onSaved(next);
    };
    return (
      <>
        <SettingsSection title={t.language}>
          <SettingsCard>
            <SettingsSelect<Settings["language"]>
              label={t.interfaceLanguage}
              hint={t.languageHint}
              value={values.language}
              disabled={disabled}
              options={[{ value: "auto", label: t.auto }, { value: "zh-CN", label: "简体中文" }, { value: "en", label: "English" }]}
              onValueChange={(language) => void save({ ...values, language })}
            />
          </SettingsCard>
        </SettingsSection>
        {Platform.OS !== "web" && (
          <SettingsCard>
            <SettingsRow label={t.platformHint} />
          </SettingsCard>
        )}
        {(
          [
            ["hover", "hoverButtons", t.hover],
            ["selection", "selectionButtons", t.selection],
          ] as const
        ).map(([mode, group, title]) => (
          <SettingsSection key={mode} title={title}>
            <SettingsCard>
              <SettingsSwitch
                label={t[`enable${mode}`]}
                value={values[mode]}
                disabled={disabled}
                onValueChange={(on) => void save({ ...values, [mode]: on })}
              />
              {actions.map((action) => action === "code" && mode === "selection" ? null : (
                <SettingsSwitch
                  key={action}
                  label={t[action]}
                  value={action === "code" ? values.hoverButtons.code : values[group][action]}
                  disabled={disabled}
                  onValueChange={(on) =>
                    void save({
                      ...values,
                      [group]: { ...values[group], [action]: on },
                    })
                  }
                />
              ))}
            </SettingsCard>
          </SettingsSection>
        ))}
        <SettingsSection title={t.screenshot}>
          <SettingsCard>
            <SettingsSwitch
              label={t.expand}
              hint={t.expandHint}
              value={values.screenshotScrollMode === "expand"}
              disabled={disabled}
              onValueChange={(on) => void save({ ...values, screenshotScrollMode: on ? "expand" : "viewport" })}
            />
          </SettingsCard>
        </SettingsSection>
        {state.saveError && (
          <SettingsCard>
            <SettingsRow label={t.saveError} error={state.saveError} />
          </SettingsCard>
        )}
      </>
    );
  };
}

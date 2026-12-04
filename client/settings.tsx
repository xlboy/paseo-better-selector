import { useSettings } from "@getpaseo/plugin/client";
import {
  SettingsAction,
  SettingsCard,
  SettingsRow,
  SettingsSection,
  SettingsSwitch,
} from "@getpaseo/plugin/client/ui";
import { Platform } from "react-native";
import { defaults, selectorSettings, type Settings } from "../shared/settings";

const actions = [
  ["text", "文本"],
  ["markdown", "Markdown"],
  ["code", "复制代码"],
  ["quote", "引用"],
  ["screenshot", "复制截图"],
] as const;

export function settingsScreen(onSaved: (values: Settings) => void) {
  return function Preferences() {
    const state = useSettings(selectorSettings);
    if (state.status === "invalid" || state.status === "error") {
      return (
        <SettingsCard>
          <SettingsAction
            label="无法读取设置"
            hint={state.error}
            actionLabel={state.status === "invalid" ? "恢复默认" : "重试"}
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
    const values = ready ? state.values : defaults;
    const disabled = !ready || state.saving;
    const save = async (next: Settings) => {
      if (ready && (await state.save(next, state.revision))) onSaved(next);
    };
    return (
      <>
        {Platform.OS !== "web" && (
          <SettingsCard>
            <SettingsRow label="悬浮操作适用于网页版和桌面端。" />
          </SettingsCard>
        )}
        {(
          [
            ["hover", "hoverButtons", "块级悬停"],
            ["selection", "selectionButtons", "划词悬浮条"],
          ] as const
        ).map(([mode, group, title]) => (
          <SettingsSection key={mode} title={title}>
            <SettingsCard>
              <SettingsSwitch
                label={`启用${title}`}
                value={values[mode]}
                disabled={disabled}
                onValueChange={(on) => void save({ ...values, [mode]: on })}
              />
              {actions.map(([action, label]) => action === "code" && mode === "selection" ? null : (
                <SettingsSwitch
                  key={action}
                  label={label}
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
        <SettingsSection title="截图">
          <SettingsCard>
            <SettingsSwitch
              label="截图展开内部纵向滚动区域"
              hint="开启后展开代码块和表格，过长时截取前部。关闭后保留当前行、列和视口高度。"
              value={values.screenshotScrollMode === "expand"}
              disabled={disabled}
              onValueChange={(on) => void save({ ...values, screenshotScrollMode: on ? "expand" : "viewport" })}
            />
          </SettingsCard>
        </SettingsSection>
        {state.saveError && (
          <SettingsCard>
            <SettingsRow label="保存失败" error={state.saveError} />
          </SettingsCard>
        )}
      </>
    );
  };
}

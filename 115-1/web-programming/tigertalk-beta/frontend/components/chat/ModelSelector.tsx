'use client';

import { Bot } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
} from '@/components/ui/Select';
import type { ProviderInfo } from '@/lib/types';

type ModelValue = { provider: string; model: string };

type ModelSelectorProps = {
  providers: ProviderInfo[];
  value: ModelValue | null;
  onChange: (value: ModelValue) => void;
};

function encode(value: ModelValue) {
  return `${value.provider}::${value.model}`;
}

function decode(raw: string): ModelValue {
  const [provider, model] = raw.split('::');
  return { provider, model };
}

export function ModelSelector({
  providers,
  value,
  onChange,
}: ModelSelectorProps) {
  const selectedProvider = providers.find((p) => p.id === value?.provider);
  const selectedModel = selectedProvider?.models.find(
    (m) => m.id === value?.model,
  );

  return (
    <Select
      // 一定要給定義明確的字串（不能是 undefined），否則從 undefined 換成真正
      // 字串時會觸發 React 的「從非受控變成受控元件」警告
      value={value ? encode(value) : ''}
      onValueChange={(raw) => onChange(decode(raw))}
      disabled={providers.length === 0}
    >
      <SelectTrigger>
        {value ? (
          <>
            <Avatar size={20} variant="outline" className="text-[11px]">
              {(selectedProvider?.label ?? value.provider)
                .charAt(0)
                .toUpperCase()}
            </Avatar>
            <span>{selectedModel?.label ?? value.model}</span>
          </>
        ) : (
          <>
            <Bot size={16} className="text-muted" />
            <span>
              {providers.length === 0 ? '尚未設定任何供應商' : '選擇模型'}
            </span>
          </>
        )}
      </SelectTrigger>
      <SelectContent>
        {providers.map((provider) => (
          <SelectGroup key={provider.id}>
            <SelectGroupLabel>{provider.label}</SelectGroupLabel>
            {provider.models.map((model) => (
              <SelectItem
                key={`${provider.id}::${model.id}`}
                value={encode({ provider: provider.id, model: model.id })}
                leading={
                  <Avatar size={18} variant="outline" className="text-[10px]">
                    {provider.label.charAt(0).toUpperCase()}
                  </Avatar>
                }
              >
                {model.label}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}

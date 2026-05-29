/**
 * Utility to parse numbered requirement lists from AI text
 * and convert them into a structured form schema.
 */

export interface ParsedField {
  id: string;
  name: string;
  label: string;
  type: 'text' | 'number' | 'select';
  required: boolean;
  options?: string[];
  placeholder?: string;
  originalLine: string;
}

export interface ParsedRequirement {
  title: string;
  fields: ParsedField[];
  fullMessage: string;
}

/**
 * Heuristically identifies if a message is a requirement gathering prompt.
 * Usually starts with "I need...", "Please provide...", or "To proceed..."
 * and follows with a numbered list.
 */
export function getRequirementSchema(content: string, agentType?: string): ParsedRequirement | null {
  // First, heuristically check if the message is actually asking for requirements.
  // We want to avoid turning regular agent plans or summaries into forms.
  const requirementKeywords = [
    /i need/i,
    /please provide/i,
    /to proceed/i,
    /provide the following/i,
    /need the following/i,
    /configuration required/i,
    /requires the following/i,
    /fill out/i,
    /following details/i,
    /following information/i,
    /can you provide/i,
    /could you provide/i,
    /we need/i,
    /provide me with/i
  ];

  const hasRequirementContext = requirementKeywords.some(pattern => pattern.test(content));
  if (!hasRequirementContext) {
    return null; // Not asking for requirements, just a normal text/list
  }

  // Regex to find numbered items: "1. Label", "2) Label", etc.
  const itemRegex = /(\d+)[\.\)]\s+([^?\n\r]+)/g;
  const matches = Array.from(content.matchAll(itemRegex));

  if (matches.length < 2) return null; // Need at least 2 items to trigger a form

  const fields: ParsedField[] = matches.map((match, index) => {
    const rawLabel = match[2].trim();
    const id = `field_${index + 1}`;
    
    // Clean up label: remove markdown bolding (**), leading/trailing colons, or parenthetical instructions
    const label = rawLabel
      .replace(/\*\*/g, '')
      .replace(/__/g, '')
      .split(':')[0]
      .split('(')[0]
      .trim();
    
    // Infer type
    let type: 'text' | 'number' | 'select' = 'text';
    let options: string[] | undefined = undefined;
    let placeholder = '';

    const lowerLabel = label.toLowerCase();

    if (lowerLabel.includes('region') || lowerLabel.includes('zone') || lowerLabel.includes('location')) {
      type = 'select';
      options = ['us-east-1', 'us-west-2', 'eu-central-1', 'ap-southeast-1'];
    } else if (lowerLabel.includes('instance type') || lowerLabel.includes('size') && !lowerLabel.includes('disk')) {
      type = 'select';
      options = ['t2.micro', 't3.small', 't3.medium', 't3.large'];
    } else if (lowerLabel.includes('disk') || lowerLabel.includes('storage') || lowerLabel.includes('volume') || lowerLabel.includes('amount') || lowerLabel.includes('ram')) {
      type = 'number';
      placeholder = 'e.g. 8';
    } else if (lowerLabel.includes('name') || lowerLabel.includes('label')) {
      type = 'text';
      placeholder = 'e.g. production-server';
    }

    return {
      id,
      name: label,
      label,
      type,
      required: true,
      options,
      placeholder,
      originalLine: match[0],
    };
  });

  return {
    title: "Configuration Required",
    fields,
    fullMessage: content,
  };
}

/**
 * Formats form values back into a numbered list that the AI understands.
 */
export function formatRequirementResponse(fields: ParsedField[], values: Record<string, any>): string {
  return fields
    .map((field, index) => `${index + 1}. ${field.label}: ${values[field.id] || values[field.name] || 'Not specified'}`)
    .join('\n');
}

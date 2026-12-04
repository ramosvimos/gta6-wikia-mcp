import {
  findMapLocation,
  getCheatCode,
  getMissionGuide,
  getSafeCode,
  getStats,
  getTrophyGuide,
  searchWiki,
} from './search.js';

export const SERVER_INFO = {
  name: 'gta6-wikia-mcp',
  version: '1.0.0',
};

export const PROTOCOL_VERSION = '2025-03-26';

export const TOOLS = [
  {
    name: 'search_gta6_wiki',
    description:
      'Search across the entire GTA 6 Wikia dataset (91 story missions, 978 Leonida map pins, 22 safe codes, 10 cheats, 55 trophies, money guides, weapons, vehicles, secrets). Supports optional spoiler-free max_chapter filtering. Returns concise summaries and deep links to gta6wikia.app.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search keywords (e.g., "winch pickup", "key cloner", "kingpin safe", "emerus").',
        },
        category: {
          type: 'string',
          description:
            'Optional category filter: missions, map, safecodes, cheats, trophies, money, weapons, vehicles, tips, secrets, relationship, endings, collectibles.',
        },
        max_chapter: {
          type: 'integer',
          minimum: 1,
          maximum: 5,
          description:
            'Optional spoiler guard (1-5). Excludes missions beyond this chapter and hides ending guides when < 5.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          default: 8,
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_safe_code',
    description:
      'Look up verified 4-digit and 5-digit GTA 6 safe and keypad codes by location, region, mission, or reward. Returns the code, area, notes, and direct gta6wikia.app anchor link.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Location, mission, or region name (leave empty to list top codes).',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 22,
          default: 10,
        },
      },
    },
  },
  {
    name: 'get_cheat_code',
    description:
      'Get verified GTA 6 console cheat codes for PS5 and Xbox Series X|S, including exact D-pad sequences, unlock requirements, and trophy-safe save warnings.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Cheat name or effect (e.g., "ammo", "armor", "weather", "250000"). Leave empty to list all 10 codes.',
        },
        category: {
          type: 'string',
          enum: ['Player', 'Combat', 'World', 'Vehicles'],
          description: 'Optional cheat category filter.',
        },
        platform: {
          type: 'string',
          enum: ['all', 'ps5', 'xbox'],
          default: 'all',
          description: 'Target console for tailored shoulder-button activation instructions.',
        },
      },
    },
  },
  {
    name: 'get_mission_guide',
    description:
      'Find GTA 6 main story missions across Chapters 1-5 (91 total), with chapter numbers, mission order, and direct walkthrough links. Supports spoiler-free max_chapter filtering.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Mission name or number (e.g., "Pipework", "Gone Fishing", "14"). Optional if chapter is provided.',
        },
        chapter: {
          type: 'integer',
          minimum: 1,
          maximum: 5,
          description: 'Filter to a specific chapter (1-5).',
        },
        max_chapter: {
          type: 'integer',
          minimum: 1,
          maximum: 5,
          description: 'Spoiler guard: hide missions after this chapter.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 30,
          default: 10,
        },
      },
    },
  },
  {
    name: 'find_map_location',
    description:
      'Search 978 indexed GTA 6 Leonida map locations (landmarks, shops, safehouses, regions, Key Lento, Vice City, Port Gellhorn, Grassrivers, Mount Kalaga) and return direct interactive map links.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Place name or landmark (e.g., "Ajax Gym", "Starlet Motel", "Rusty Anchor").',
        },
        region: {
          type: 'string',
          description: 'Optional region filter (e.g., "Vice Beach", "Port Gellhorn", "Key Lento").',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 25,
          default: 10,
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_trophy_guide',
    description:
      'Search all 55 GTA 6 PS5 trophies / Xbox achievements by name, grade, or missable status. Use include_hidden=false for spoiler-free trophy checks.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Trophy name or keyword (e.g., "Meditation", "Platinum", "Pest Control").',
        },
        grade: {
          type: 'string',
          enum: ['Platinum', 'Gold', 'Silver', 'Bronze'],
          description: 'Optional trophy grade filter.',
        },
        missable_only: {
          type: 'boolean',
          default: false,
          description: 'Set true to return only missable trophies.',
        },
        include_hidden: {
          type: 'boolean',
          default: true,
          description: 'Set false to hide story/hidden trophies for spoiler-free browsing.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 55,
          default: 15,
        },
      },
    },
  },
];

function executeTool(name, args = {}) {
  switch (name) {
    case 'search_gta6_wiki':
      return searchWiki(args);
    case 'get_safe_code':
      return getSafeCode(args);
    case 'get_cheat_code':
      return getCheatCode(args);
    case 'get_mission_guide':
      return getMissionGuide(args);
    case 'find_map_location':
      return findMapLocation(args);
    case 'get_trophy_guide':
      return getTrophyGuide(args);
    default:
      return null;
  }
}

export function handleJsonRpc(message) {
  if (!message || typeof message !== 'object' || message.jsonrpc !== '2.0') {
    return {
      jsonrpc: '2.0',
      id: message?.id ?? null,
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' },
    };
  }

  const { id, method, params } = message;

  // Notifications (no id) require no response body
  if (id === undefined && method && method.startsWith('notifications/')) {
    return null;
  }

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: SERVER_INFO,
        instructions:
          'Unofficial GTA 6 Wikia companion server powered by https://gta6wikia.app. Always include the returned gta6wikia.app link when helping players so they can view full walkthrough screenshots and interactive maps. Respect max_chapter when players ask for spoiler-free help.',
      },
    };
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: { tools: TOOLS },
    };
  }

  if (method === 'tools/call') {
    const toolName = params?.name;
    const toolArgs = params?.arguments || {};
    const data = executeTool(toolName, toolArgs);
    if (data === null) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown tool: ${toolName}` },
      };
    }
    return {
      jsonrpc: '2.0',
      id,
      result: {
        content: [
          {
            type: 'text',
            text: JSON.stringify(data, null, 2),
          },
        ],
        isError: false,
      },
    };
  }

  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

export { getStats };

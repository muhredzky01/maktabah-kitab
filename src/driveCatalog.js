function decodeHtml(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
}

const driveFieldMask =
  "items(parent,modified_date_millis,modified_by_me_date_millis,last_viewed_by_me_date_millis,file_size,owner(id,focus_user_id,is_me,type),shortcut_details(target_id,target_mime_type,target_lookup_status),last_modifying_user(id,focus_user_id,is_me,type),has_thumbnail,thumbnail_version,title,mime_type,id,resource_key,shared,shared_with_me_date_millis,capabilities(can_copy_non_authoritative,can_download_non_authoritative,can_copy,can_download,can_edit,can_add_children,can_delete,can_remove_children,can_share,can_trash,can_rename,can_read_team_drive,can_move_team_drive_item,can_delete_children),user_role,explicitly_trashed,quota_bytes_used,starred,file_extension,sharing_user(id,focus_user_id,is_me,type),spaces,trashed,restricted,version,viewed,team_drive_id,has_own_permissions,create_date_millis,trashing_user(id,focus_user_id,is_me,type),trashed_date_millis,has_visitor_permissions,folder_color,folder_features),continuation_token,search_response_metadata(incomplete_search,moonshine_item_ids,query_suggestions(spell_response,nlp_response))";
const nonBookPattern = /\b(?:promo(?:si)?|iklan|info akses|akses gdrive|jasa copy|shortcut to|gabung grup|undangan grup|join grup|copy folder)\b/i;

export function normalizeBookTitle(title) {
  return title.replace(/['’](?=\s*(?:Ilal|Uqala)\b)/giu, "ʿ").replace(/\s+/gu, " ").trim();
}

export function isNonBookEntry(name, path = []) {
  return [...path, name].some((part) => nonBookPattern.test(part));
}

export function parseDriveApiPage(response) {
  if (!Array.isArray(response) || !Array.isArray(response[0])) {
    throw new TypeError("Respons daftar Google Drive tidak valid.");
  }

  return {
    items: response[0].map(([id, , name, mimeType]) => {
      if (typeof id !== "string" || typeof name !== "string" || typeof mimeType !== "string") {
        throw new TypeError("Entri daftar Google Drive tidak valid.");
      }
      const isFolder = mimeType === "application/vnd.google-apps.folder";
      const format = isFolder
        ? null
        : name.match(/\.(pdf|epub|mobi|azw3|djvu|docx?|rtf|txt|mp4)$/i)?.[1].toLowerCase() ??
          ({ "application/pdf": "pdf", "video/mp4": "mp4" }[mimeType] ?? null);
      return { id, name, type: isFolder ? "folder" : "file", format };
    }),
    nextPageToken: typeof response[1] === "string" && response[1] ? response[1] : null
  };
}

export async function fetchDriveApiPages(folderId, apiKeys, fetchImpl = fetch) {
  const query = Array(44).fill(null);
  query[4] = 0;
  query[21] = 0;
  query[24] = [4, 1, 1];
  query[35] = [[1]];
  query[43] = [[folderId, 0]];

  const requestPage = async (apiKey, cursor) => {
    const response = await fetchImpl(
      `https://drivefrontend-pa.clients6.google.com/v1/items:list?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json+protobuf",
          referer: "https://drive.google.com/",
          "x-goog-fieldmask": driveFieldMask
        },
        body: JSON.stringify([query, [50, cursor, [2, 5]]]),
        signal: AbortSignal.timeout(25_000)
      }
    );
    if (!response.ok) {
      const error = new Error(`Drive API HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return parseDriveApiPage(await response.json());
  };

  let apiKey;
  let page;
  let lastKeyError;
  for (const candidate of apiKeys) {
    try {
      page = await requestPage(candidate, "");
      apiKey = candidate;
      break;
    } catch (error) {
      if (![400, 401, 403].includes(error.status)) throw error;
      lastKeyError = error;
    }
  }
  if (!page) {
    throw new Error(`Tidak dapat mengakses daftar publik Google Drive: ${lastKeyError?.message ?? "API key tidak ditemukan"}`);
  }

  const items = [...page.items];
  while (page.nextPageToken) {
    page = await requestPage(apiKey, page.nextPageToken);
    items.push(...page.items);
  }
  return { items, apiKey };
}

export function extractDriveApiKeys(html) {
  return [...new Set(html.match(/AIza[\w-]{30,}/g) ?? [])];
}

export function parseFolderItems(html) {
  return [...html.matchAll(/data-id="([^"]+)"[^>]*jsname="vtaz5c"[^>]*data-tooltip="([^"]+)"/g)]
    .map(([, id, rawName]) => {
      const tooltip = decodeHtml(rawName);
      const isFolder = tooltip.endsWith(" Shared folder");
      const extensionLabel = isFolder
        ? null
        : tooltip.match(/\s(PDF|EPUB|MOBI|AZW3|DJVU|DOCX?|RTF|TXT|MP4)$/i)?.[1].toLowerCase() ?? null;
      const name = isFolder
        ? tooltip.replace(/ Shared folder$/, "")
        : extensionLabel
          ? tooltip.replace(new RegExp(`\\s${extensionLabel}$`, "i"), "")
          : tooltip;
      const format = isFolder
        ? null
        : extensionLabel ?? name.match(/\.(pdf|epub|mobi|azw3|djvu|docx?|rtf|txt|mp4)$/i)?.[1].toLowerCase() ?? null;
      return {
        id,
        name,
        type: isFolder ? "folder" : "file",
        format
      };
    });
}

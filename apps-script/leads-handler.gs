/**
 * Axiom Study Circle — Google Apps Script Backend
 * Handles BOTH:
 *   1. doPost() — Saves website inquiry form leads into a "Website Leads" tab.
 *   2. doGet()  — Serves live Google rating & review count (cached 6 hours)
 *                 from Google Places API (New), keeping your API key private.
 *
 * SETUP (3 minutes, free):
 * 1. Open your Google Sheet tracker -> Extensions -> Apps Script.
 * 2. Paste this file's contents and click Save.
 * 3. (Optional — for live Google rating):
 *    Go to Project Settings -> Script Properties -> Add:
 *      - PLACES_API_KEY : your Google Cloud Places API (New) key
 *      - PLACE_ID       : your Axiom Study Circle Google Place ID
 *    (Restrict the key to "Places API (New)" in Google Cloud Console.)
 * 4. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 5. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *    and paste it into `SHEET_ENDPOINT` in assets/js/main.js.
 */

var SHEET_TAB_NAME = 'Website Leads';

function doGet() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('gbp_rating');
  if (cached) {
    return ContentService
      .createTextOutput(cached)
      .setMimeType(ContentService.MimeType.JSON);
  }

  var props = PropertiesService.getScriptProperties();
  var apiKey = props.getProperty('PLACES_API_KEY');
  var placeId = props.getProperty('PLACE_ID');

  if (!apiKey || !placeId) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: 'PLACES_API_KEY or PLACE_ID not configured' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  try {
    var url = 'https://places.googleapis.com/v1/places/' + encodeURIComponent(placeId)
      + '?fields=rating,userRatingCount,googleMapsUri';
    var res = UrlFetchApp.fetch(url, {
      method: 'get',
      headers: { 'X-Goog-Api-Key': apiKey },
      muteHttpExceptions: true
    });

    if (res.getResponseCode() !== 200) {
      return ContentService
        .createTextOutput(JSON.stringify({ ok: false, status: res.getResponseCode() }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    var data = JSON.parse(res.getContentText());
    var payload = JSON.stringify({
      ok: true,
      rating: data.rating || null,
      count: data.userRatingCount || 0,
      url: data.googleMapsUri || 'https://g.page/r/CZ0TFHvh1mBUEBM/review',
      updatedAt: new Date().toISOString()
    });

    cache.put('gbp_rating', payload, 21600); // cache 6 hours
    return ContentService
      .createTextOutput(payload)
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_TAB_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_TAB_NAME);
      sheet.appendRow([
        'Timestamp (IST)',
        'Student Name',
        'Class',
        'Subject / Plan',
        'Phone / WhatsApp',
        'Preferred Callback',
        'Source Page',
        'Status'
      ]);
      sheet.getRange(1, 1, 1, 8).setFontWeight('bold');
    }

    var p = e.parameter || {};
    var ts = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm:ss');

    sheet.appendRow([
      ts,
      p.student_name || '',
      p.student_class || '',
      p.subject || '',
      p.phone || '',
      p.callback_time || '',
      p.source || '',
      'New'
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

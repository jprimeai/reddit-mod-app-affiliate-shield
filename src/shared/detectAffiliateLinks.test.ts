import assert from 'node:assert/strict';
import test from 'node:test';
import { detectAffiliateLinks, extractUrls } from './detectAffiliateLinks.js';

void test('extractUrls finds plain, markdown, and bare amazon links', () => {
  const text =
    'Check https://example.com/deal and [buy](https://shareasale.com/r.cfm?id=1) plus amazon.com/dp/B123?tag=aff-20';
  const urls = extractUrls(text);
  assert.ok(urls.some((url) => url.includes('example.com')));
  assert.ok(urls.some((url) => url.includes('shareasale.com')));
  assert.ok(urls.some((url) => url.includes('amazon.com')));
});

void test('detectAffiliateLinks flags amazon tag links', () => {
  const result = detectAffiliateLinks(
    'Buy here https://www.amazon.com/dp/B123?tag=myaff-20'
  );
  assert.equal(result.hasAffiliateLinks, true);
  assert.equal(result.matches.length, 1);
  assert.ok(result.matches[0]?.confidence);
});

void test('detectAffiliateLinks respects allowed domains', () => {
  const result = detectAffiliateLinks(
    'Partner link https://partners.example.com/?ref=123',
    {
      allowedDomains: 'partners.example.com',
      sensitivity: 'strict',
    }
  );
  assert.equal(result.hasAffiliateLinks, false);
});

void test('networks_only ignores generic query params', () => {
  const result = detectAffiliateLinks('https://shop.com/item?ref=abc', {
    sensitivity: 'networks_only',
  });
  assert.equal(result.hasAffiliateLinks, false);
});

void test('strict mode flags ref parameters with confidence', () => {
  const result = detectAffiliateLinks('https://shop.com/item?ref=abc', {
    sensitivity: 'strict',
  });
  assert.equal(result.hasAffiliateLinks, true);
  assert.equal(result.matches[0]?.confidence, 'medium');
});

void test('detectAffiliateLinks identifies link-only posts', () => {
  const result = detectAffiliateLinks('https://amzn.to/abc123', {
    sensitivity: 'standard',
  });
  assert.equal(result.isLinkOnlyPost, true);
});

void test('detectAffiliateLinks dedupes markdown links with bracket suffix', () => {
  const result = detectAffiliateLinks(
    '[https://amazon.com/dp/B123?tag=affiliate-20](https://amazon.com/dp/B123?tag=affiliate-20)'
  );
  assert.equal(result.hasAffiliateLinks, true);
  assert.equal(result.matches.length, 1);
  assert.equal(
    result.matches[0]?.url,
    'https://amazon.com/dp/B123?tag=affiliate-20'
  );
});

void test('detectAffiliateLinks ignores subreddit names containing affiliate', () => {
  const result = detectAffiliateLinks(
    'https://www.reddit.com/r/affiliate_shield_dev'
  );
  assert.equal(result.hasAffiliateLinks, false);
});

void test('detectAffiliateLinks flags dedicated affiliate path segments', () => {
  const result = detectAffiliateLinks('https://shop.example.com/affiliate/deals');
  assert.equal(result.hasAffiliateLinks, true);
  assert.equal(result.matches[0]?.reason, 'Affiliate path segment');
});

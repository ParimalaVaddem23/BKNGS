# Requirements: BOOK-2 - Retrieve Booking Using Non-Existing Booking ID

Generated: 2026-12-01 10:07:33

## Issue Details

| Field | Value |
|-------|-------|
| **Issue Key** | BOOK-2 |
| **Title** | Retrieve Booking Using Non-Existing Booking ID |
| **Type** | Story |
| **Status** | To Do |
| **Assignee** | Parimala |
| **Story Points** | N/A |
| **Created** | 2026-09-06T11:05:28.453+0530 |
| **Jira Link** | [BOOK-2](https://parimalavaddem23.atlassian.net/browse/BOOK-2) |

## Description

{'type': 'doc', 'version': 1, 'content': [{'type': 'paragraph', 'content': [{'type': 'text', 'text': 'Objective:', 'marks': [{'type': 'strong'}]}, {'type': 'text', 'text': ' Verify that the API handles unknown booking IDs correctly.'}], 'attrs': {'localId': 'fae11d5ace7c'}}, {'type': 'paragraph', 'content': [{'type': 'text', 'text': 'Steps:', 'marks': [{'type': 'strong'}]}], 'attrs': {'localId': '370e1482a6b9'}}, {'type': 'orderedList', 'attrs': {'order': 1, 'localId': '02b4d551550c'}, 'content': [{'type': 'listItem', 'attrs': {'localId': '124e6e0fb57a'}, 'content': [{'type': 'paragraph', 'content': [{'type': 'text', 'text': 'Send a GET request to '}, {'type': 'inlineCard', 'attrs': {'url': 'https://parimalavaddem23.atlassian.net/wiki/spaces/BO/pages/14155970/Booking+APIs', 'localId': '1445f62ffde2'}}, {'type': 'text', 'text': ' '}], 'attrs': {'localId': 'e205ba58fd46'}}]}, {'type': 'listItem', 'attrs': {'localId': '67e4dcde33a1'}, 'content': [{'type': 'paragraph', 'content': [{'type': 'text', 'text': 'Verify the response.'}], 'attrs': {'localId': '9a33dddf7721'}}]}]}, {'type': 'paragraph', 'content': [{'type': 'text', 'text': 'Expected Result:', 'marks': [{'type': 'strong'}]}], 'attrs': {'localId': 'c9868d8ed01d'}}, {'type': 'bulletList', 'content': [{'type': 'listItem', 'attrs': {'localId': '527f01863c82'}, 'content': [{'type': 'paragraph', 'content': [{'type': 'text', 'text': 'Status Code = '}, {'type': 'text', 'text': '404 Not Found', 'marks': [{'type': 'code'}]}], 'attrs': {'localId': '45c7beae644c'}}]}, {'type': 'listItem', 'attrs': {'localId': 'dac30482087f'}, 'content': [{'type': 'paragraph', 'content': [{'type': 'text', 'text': 'Appropriate error response is returned.'}], 'attrs': {'localId': '1448a4f362ac'}}]}, {'type': 'listItem', 'attrs': {'localId': '29bad330ff97'}, 'content': [{'type': 'paragraph', 'content': [{'type': 'text', 'text': 'No booking details are displayed.'}], 'attrs': {'localId': '694e7bcd6ed6'}}]}], 'attrs': {'localId': '4239480bec42'}}]}

## Acceptance Criteria

Objective: Verify that the API handles unknown booking IDs correctly.

Steps:

1. Send a GET request to [Link: https://parimalavaddem23.atlassian.net/wiki/spaces/BO/pages/14155970/Booking+APIs]
2. Verify the response.

Expected Result:

• Status Code = 404 Not Found
• Appropriate error response is returned.
• No booking details are displayed.

## Labels

None

## Test Implementation Notes

### Key Scenarios
Based on the acceptance criteria above, the following test scenarios should be implemented:
- [ ] Test scenario 1
- [ ] Test scenario 2
- [ ] Test scenario 3

### Dependencies & Preconditions
- List any dependencies here

### Edge Cases
- List any edge cases identified in the requirements

---

*This document was auto-generated from Jira issue BOOK-2 and linked Confluence pages.*
*Last updated: 2026-12-01 10:07:33*

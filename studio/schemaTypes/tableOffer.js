import { defineField, defineType } from 'sanity'
import { SLOT_OPTIONS, wholePercent, toNotBeforeFrom, knownTimes, noRepeatedTimes } from './offerRules.js'

const percent = (Rule) => Rule.required().integer().min(0).max(100).custom(wholePercent).error('Use a whole number from 0 to 100.')

export default defineType({
  name: 'tableOffer',
  title: 'Table offer',
  type: 'document',
  description: 'The discount shown to guests who book a table on the website. There is only one of these. Publish to put changes on the live site.',
  fields: [
    defineField({
      name: 'enabled',
      title: 'Offer is on',
      type: 'boolean',
      description: 'Switch off to remove the offer from the whole site. Everything below is kept.',
      initialValue: true,
    }),
    defineField({
      name: 'defaultDiscount',
      title: 'Usual discount (%)',
      type: 'number',
      description: 'A whole number from 0 to 100. Applies to every date and time unless a rule below says otherwise. 0 = no offer.',
      initialValue: 10,
      validation: percent,
    }),
    defineField({
      name: 'slotOverrides',
      title: 'Different discount for a time',
      type: 'array',
      description: 'Optional. Use this when one time of day always has its own discount, for example 8 PM. A date rule below beats this.',
      of: [
        {
          type: 'object',
          name: 'slotOverride',
          fields: [
            defineField({ name: 'time', title: 'Time', type: 'string', options: { list: SLOT_OPTIONS, layout: 'dropdown' }, validation: (Rule) => Rule.required().custom((v) => knownTimes([v])) }),
            defineField({ name: 'discount', title: 'Discount (%)', type: 'number', description: '0 = no offer at this time.', validation: percent }),
          ],
          preview: { select: { t: 'time', d: 'discount' }, prepare: ({ t, d }) => ({ title: `${t || 'Pick a time'}: ${d ?? '?'}% off` }) },
        },
      ],
      validation: (Rule) => Rule.custom(noRepeatedTimes),
    }),
    defineField({
      name: 'dateRules',
      title: 'Special dates',
      type: 'array',
      description: 'Optional. A different discount for a day or a run of days, for every time or only some times. The best match wins: special date, then a time above, then the usual discount.',
      of: [
        {
          type: 'object',
          name: 'dateRule',
          fields: [
            defineField({ name: 'label', title: 'Note for yourself', type: 'string', description: 'Only you see this, for example "Diwali weekend".' }),
            defineField({ name: 'fromDate', title: 'First day', type: 'date', description: 'India dates.', validation: (Rule) => Rule.required().error('Choose the first day.') }),
            defineField({
              name: 'toDate',
              title: 'Last day',
              type: 'date',
              description: 'The same day as the first day for a single day.',
              validation: (Rule) => Rule.required().error('Choose the last day.').custom((v, ctx) => toNotBeforeFrom(v, ctx?.parent)),
            }),
            defineField({
              name: 'slots',
              title: 'Which times',
              type: 'array',
              of: [{ type: 'string' }],
              options: { list: SLOT_OPTIONS },
              description: 'Leave empty for every time of the day. Or tick only the times this rule is for.',
              validation: (Rule) => Rule.custom(knownTimes),
            }),
            defineField({ name: 'discount', title: 'Discount (%)', type: 'number', description: 'A whole number from 0 to 100. 0 = no offer on these dates.', validation: percent }),
          ],
          preview: {
            select: { l: 'label', f: 'fromDate', t: 'toDate', d: 'discount' },
            prepare: ({ l, f, t, d }) => ({ title: `${l || 'Special dates'}: ${d ?? '?'}% off`, subtitle: f ? (t && t !== f ? `${f} to ${t}` : f) : 'No dates yet' }),
          },
        },
      ],
    }),
  ],
  preview: { prepare: () => ({ title: 'Table offer' }) },
})

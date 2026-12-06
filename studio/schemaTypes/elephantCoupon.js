import { defineField, defineType } from 'sanity'

const prizeList = (name, title, description) =>
  defineField({
    name,
    title,
    type: 'array',
    description,
    of: [
      {
        type: 'object',
        name: 'prize',
        fields: [
          defineField({ name: 'text', title: 'Prize text', type: 'string', description: 'Exactly what the guest sees, in your words.', validation: (Rule) => Rule.required().max(120).error('Type the prize (up to 120 characters).') }),
          defineField({
            name: 'weight',
            title: 'How often (1 to 20)',
            type: 'number',
            description: 'Higher comes up more often. 10 is the usual.',
            initialValue: 10,
            validation: (Rule) => Rule.required().integer().min(1).max(20).error('Use a whole number from 1 to 20.'),
          }),
        ],
        preview: { select: { t: 'text', w: 'weight' }, prepare: ({ t, w }) => ({ title: t || 'Type the prize', subtitle: `How often: ${w ?? 10}` }) },
      },
    ],
  })

export default defineType({
  name: 'elephantCoupon',
  title: 'Elephant coupon',
  type: 'document',
  description: 'The treat a guest can win after feeding the Fursat elephant on the website. There is only one of these. Nothing shows on the site until you switch it on AND add at least one prize. Publish to put changes on the live site.',
  fields: [
    defineField({
      name: 'enabled',
      title: 'Coupon is on',
      type: 'boolean',
      description: 'Off (the default): the elephant can be fed, but no coupon or offer is shown anywhere.',
      initialValue: false,
    }),
    prizeList('foodPrizes', 'Prizes after feeding food', 'One of these is picked when a guest feeds the elephant food. Empty = no coupon for food.'),
    prizeList('drinkPrizes', 'Prizes after feeding a drink', 'One of these is picked when a guest feeds the elephant a drink. Empty = no coupon for drinks.'),
    defineField({
      name: 'validDays',
      title: 'Valid for (days)',
      type: 'number',
      description: 'How many days the coupon works after it is won. 1 to 30.',
      initialValue: 7,
      validation: (Rule) => Rule.integer().min(1).max(30).error('Use a whole number of days from 1 to 30.'),
    }),
    defineField({
      name: 'termsText',
      title: 'Terms',
      type: 'text',
      rows: 4,
      description: 'Shown on the coupon, for example when and how it can be used.',
      validation: (Rule) => Rule.custom((v, ctx) => (ctx?.document?.enabled && !String(v || '').trim() ? 'Add the terms guests will see on the coupon.' : true)).warning(),
    }),
    defineField({ name: 'claimNote', title: 'Note under the claim button (optional)', type: 'string', description: 'One short line, optional.', validation: (Rule) => Rule.max(160) }),
  ],
  preview: { select: { on: 'enabled' }, prepare: ({ on }) => ({ title: 'Elephant coupon', subtitle: on ? 'On' : 'Off' }) },
})

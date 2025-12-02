import { NextRequest, NextResponse } from 'next/server'
import { UserSubmission } from '@/types/quiz'
import { generateArchetypeCombinationId } from '@/utils/scoring'

export async function POST(request: NextRequest) {
  console.log('🚀 Quiz submission received!')
  try {
    const submission: UserSubmission = await request.json()
    console.log('📝 Submission data:', submission)
    
    // Validate the submission
    // Note: name is optional (may be empty string) since we no longer collect it upfront
    if (!submission.email || !submission.result) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Check if ActiveCampaign is configured
    const isActiveCampaignConfigured = !!(
      process.env.AC_API_KEY &&
      process.env.AC_BASE_URL
    )

    console.log('🔍 ActiveCampaign Configuration Check:')
    console.log('   - API Key present:', !!process.env.AC_API_KEY)
    console.log('   - Base URL present:', !!process.env.AC_BASE_URL)
    console.log('   - Base URL:', process.env.AC_BASE_URL)
    console.log('   - List ID configured:', !!process.env.AC_LIST_ID)
    console.log('   - List ID value:', process.env.AC_LIST_ID || '12 (default)')
    console.log('   - Field ID configured:', !!process.env.AC_FIELD_ARCHETYPE_COMBO)
    console.log('   - Is Configured:', isActiveCampaignConfigured)

    if (!isActiveCampaignConfigured) {
      // Store submission locally for now (development mode)
      console.log('📋 Quiz Submission (ActiveCampaign not configured):', {
        name: submission.name,
        email: submission.email,
        result: submission.result.description,
        timestamp: submission.timestamp
      })

      return NextResponse.json({
        success: true,
        message: 'Quiz results submitted successfully (stored locally)',
        mode: 'development'
      })
    }

    let activeCampaignSuccess = false
    let listSubscriptionSuccess = false

    // Generate the style slug (e.g., "natural-romantic-bold")
    const styleSlug = generateArchetypeCombinationId(submission.result)

    // Prepare data for ActiveCampaign
    const activeCampaignData = {
      contact: {
        email: submission.email,
        // Only include firstName if we have a name (it's optional in ActiveCampaign)
        ...(submission.name && { firstName: submission.name }),
        // Custom fields for quiz results - only include if field IDs are configured
        // ActiveCampaign API requires field IDs to be integers
        fieldValues: process.env.AC_FIELD_ARCHETYPE_COMBO ? [
          {
            field: parseInt(process.env.AC_FIELD_ARCHETYPE_COMBO, 10), // Field ID 50 - stores the style slug
            value: styleSlug
          }
        ] : []
      }
    }

    // Add tags based on the archetype
    const tags = [
      `Style: ${submission.result.primary.charAt(0).toUpperCase() + submission.result.primary.slice(1)}`
    ]
    if (submission.result.secondary) {
      tags.push(`Secondary: ${submission.result.secondary.charAt(0).toUpperCase() + submission.result.secondary.slice(1)}`)
    }

    // Try to send to ActiveCampaign
    let contactId: string | undefined
    
    try {
      console.log('🔄 Attempting to send to ActiveCampaign...')
      const acResponse = await fetch(`${process.env.AC_BASE_URL}/api/3/contacts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Api-Token': process.env.AC_API_KEY || ''
        },
        body: JSON.stringify(activeCampaignData)
      })

      if (acResponse.ok) {
        const contactData = await acResponse.json()
        contactId = contactData.contact?.id
        console.log('✅ Successfully saved to ActiveCampaign!')
        console.log('   - Contact ID:', contactId)
        console.log('   - Email:', submission.email)
        console.log('   - Name:', submission.name)
        console.log('   - Style Slug:', styleSlug)
        activeCampaignSuccess = true
      } else {
        const errorData = await acResponse.text()
        console.error('❌ ActiveCampaign API error:', {
          status: acResponse.status,
          statusText: acResponse.statusText,
          error: errorData,
          url: `${process.env.AC_BASE_URL}/api/3/contacts`,
          apiKeyPrefix: process.env.AC_API_KEY?.substring(0, 8) + '...'
        })
        
        // Log the submission locally as fallback
        console.log('💾 Storing submission locally due to AC error:', {
          name: submission.name,
          email: submission.email,
          result: submission.result.description,
          timestamp: submission.timestamp,
          reason: 'ActiveCampaign API error'
        })
      }
    } catch (error) {
      console.error('❌ ActiveCampaign request failed:', error)
      console.log('💾 Storing submission locally due to AC connection error:', {
        name: submission.name,
        email: submission.email,
        result: submission.result.description,
        timestamp: submission.timestamp,
        reason: 'ActiveCampaign connection error'
      })
    }

    // Add contact to list if contact was created successfully
    if (activeCampaignSuccess && contactId) {
      // Parse list ID and contact ID as integers (ActiveCampaign API requires numbers, not strings)
      const listId = process.env.AC_LIST_ID ? parseInt(process.env.AC_LIST_ID, 10) : 12
      const contactIdInt = parseInt(contactId, 10)

      console.log(`📋 Adding contact to ActiveCampaign list ID ${listId}...`)
      console.log(`   - Contact ID: ${contactIdInt}`)
      console.log(`   - Email: ${submission.email}`)

      try {
        const listPayload = {
          contactList: {
            list: listId,
            contact: contactIdInt,
            status: 1 // 1 = active, 2 = unsubscribed
          }
        }
        console.log('   - List subscription payload:', JSON.stringify(listPayload, null, 2))

        const listResponse = await fetch(`${process.env.AC_BASE_URL}/api/3/contactLists`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Api-Token': process.env.AC_API_KEY || ''
          },
          body: JSON.stringify(listPayload)
        })

        if (listResponse.ok) {
          const listData = await listResponse.json()
          listSubscriptionSuccess = true
          console.log('✅ Successfully added contact to list', listId)
          console.log('   - List subscription response:', JSON.stringify(listData, null, 2))
        } else {
          const listError = await listResponse.text()
          console.error(`❌ Failed to add contact to list ${listId}:`)
          console.error('   - Status:', listResponse.status, listResponse.statusText)
          console.error('   - Error details:', listError)
          console.error('   - API URL:', `${process.env.AC_BASE_URL}/api/3/contactLists`)
        }
      } catch (listError) {
        console.error(`❌ Exception while adding contact to list ${listId}:`, listError)
      }
    } else {
      if (!activeCampaignSuccess) {
        console.log('⚠️ Skipping list subscription - ActiveCampaign contact creation failed')
      } else if (!contactId) {
        console.error('⚠️ Skipping list subscription - No contact ID returned from ActiveCampaign')
      }
    }

    // Add tags if contact was created successfully
    if (activeCampaignSuccess && contactId && tags.length > 0) {
      const contactIdInt = parseInt(contactId, 10)
      console.log('🏷️ Adding tags to contact:', tags)

      for (const tagName of tags) {
        try {
          // First, create or get the tag
          const tagResponse = await fetch(`${process.env.AC_BASE_URL}/api/3/tags`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Api-Token': process.env.AC_API_KEY || ''
            },
            body: JSON.stringify({
              tag: {
                tag: tagName,
                tagType: 'contact'
              }
            })
          })

          let tagId
          if (tagResponse.ok) {
            const tagData = await tagResponse.json()
            tagId = tagData.tag?.id ? parseInt(tagData.tag.id, 10) : undefined
          } else {
            // Tag might already exist, try to find it
            const existingTagResponse = await fetch(`${process.env.AC_BASE_URL}/api/3/tags?search=${encodeURIComponent(tagName)}`, {
              headers: {
                'Api-Token': process.env.AC_API_KEY || ''
              }
            })

            if (existingTagResponse.ok) {
              const existingTagData = await existingTagResponse.json()
              const foundTagId = existingTagData.tags?.[0]?.id
              tagId = foundTagId ? parseInt(foundTagId, 10) : undefined
            }
          }

          // Then add the tag to the contact
          if (tagId) {
            const contactTagResponse = await fetch(`${process.env.AC_BASE_URL}/api/3/contactTags`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Api-Token': process.env.AC_API_KEY || ''
              },
              body: JSON.stringify({
                contactTag: {
                  contact: contactIdInt,
                  tag: tagId
                }
              })
            })

            if (contactTagResponse.ok) {
              console.log(`✅ Added tag "${tagName}" to contact`)
            } else {
              console.error(`❌ Failed to add tag "${tagName}" to contact`)
            }
          }
        } catch (tagError) {
          console.error(`Error adding tag "${tagName}":`, tagError)
          // Continue with other tags even if one fails
        }
      }
    }

    // Store submission locally as backup (optional)
    console.log('Quiz submission:', {
      name: submission.name,
      email: submission.email,
      result: submission.result.description,
      timestamp: submission.timestamp
    })

    // Log final status
    console.log('📊 Final Submission Status:')
    console.log('   - Contact created:', activeCampaignSuccess)
    console.log('   - Added to list:', listSubscriptionSuccess)
    console.log('   - Contact ID:', contactId || 'N/A')

    return NextResponse.json({
      success: true,
      message: activeCampaignSuccess
        ? 'Quiz results submitted successfully'
        : 'Quiz results submitted successfully (stored locally)',
      activeCampaignStatus: activeCampaignSuccess ? 'success' : 'failed',
      listSubscriptionStatus: listSubscriptionSuccess ? 'success' : 'failed',
      contactId: contactId
    })

  } catch (error) {
    console.error('Error processing quiz submission:', error)
    
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}